package vn.ptit.coffee.service;

import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.ptit.coffee.dto.CreateOrderRequest;
import vn.ptit.coffee.dto.OrderItemRequest;
import vn.ptit.coffee.entity.*;
import vn.ptit.coffee.repository.*;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.*;

@Service
@RequiredArgsConstructor
public class OrderService {
    private final OrderRepository orderRepository;
    private final InvoiceRepository invoiceRepository;
    private final BranchRepository branchRepository;
    private final CafeTableRepository tableRepository;
    private final StaffRepository staffRepository;
    private final ProductSizeRepository productSizeRepository;
    private final ProductRepository productRepository;
    private final RecipeItemRepository recipeItemRepository;
    private final BranchInventoryRepository inventoryRepository;
    private final StockTransactionRepository stockTxRepository;

    @Transactional
    public Order createAndPayOrder(CreateOrderRequest req, Long staffId) {
        if (req.getItems() == null || req.getItems().isEmpty()) {
            throw new RuntimeException("Giỏ hàng trống, vui lòng chọn ít nhất 1 món!");
        }

        Branch branch;
        CafeTable table = null;
        if ("QR_TABLE".equalsIgnoreCase(req.getOrderChannel())) {
            table = tableRepository.findByQrToken(req.getQrToken())
                    .orElseThrow(() -> new RuntimeException("Mã QR bàn không hợp lệ hoặc không tồn tại!"));
            if ("LOCKED".equalsIgnoreCase(table.getStatus())) {
                throw new RuntimeException("Bàn hiện đang tạm khóa, vui lòng liên hệ nhân viên!");
            }
            branch = table.getBranch();
        } else {
            Long bId = req.getBranchId() != null ? req.getBranchId() : 1L;
            branch = branchRepository.findById(bId)
                    .orElseThrow(() -> new RuntimeException("Không tìm thấy chi nhánh!"));
            if (req.getTableId() != null) {
                table = tableRepository.findById(req.getTableId()).orElse(null);
            }
        }

        Staff cashier = (staffId != null) ? staffRepository.findById(staffId).orElse(null) : null;

        Order order = new Order();
        String code = "ORD-" + LocalDateTime.now().format(DateTimeFormatter.ofPattern("yyMMddHHmmss")) + "-" + (100 + new Random().nextInt(900));
        order.setOrderCode(code);
        order.setBranch(branch);
        order.setTable(table);
        order.setCashier(cashier);
        order.setOrderChannel(req.getOrderChannel() != null ? req.getOrderChannel() : "POS");
        order.setStatus("PAID_WAITING");
        order.setCreatedAt(LocalDateTime.now());

        BigDecimal totalAmount = BigDecimal.ZERO;
        List<OrderDetail> details = new ArrayList<>();

        // Gom tổng nhu cầu nguyên liệu của cả đơn để khóa bi quan & kiểm tra 1 lần
        Map<Long, Double> requiredIngredients = new LinkedHashMap<>();

        for (OrderItemRequest itemReq : req.getItems()) {
            ProductSize ps = productSizeRepository.findById(itemReq.getProductSizeId())
                    .orElseThrow(() -> new RuntimeException("Không tìm thấy kích cỡ sản phẩm!"));
            Product prod = ps.getProduct();
            if (!Boolean.TRUE.equals(prod.getIsAvailable())) {
                throw new RuntimeException("Món '" + prod.getName() + "' hiện đang tạm hết nguyên liệu!");
            }

            BigDecimal unitPrice = prod.getBasePrice().add(ps.getPriceAdjustment());
            totalAmount = totalAmount.add(unitPrice.multiply(BigDecimal.valueOf(itemReq.getQuantity())));

            OrderDetail od = new OrderDetail();
            od.setOrder(order);
            od.setProductSize(ps);
            od.setQuantity(itemReq.getQuantity());
            od.setUnitPrice(unitPrice);
            od.setSugarLevel(itemReq.getSugarLevel() != null ? itemReq.getSugarLevel() : "100%");
            od.setIceLevel(itemReq.getIceLevel() != null ? itemReq.getIceLevel() : "Vừa");
            od.setNote(itemReq.getNote());
            details.add(od);

            // Tính định mức nguyên liệu tiêu hao (có tính hao hụt %)
            List<RecipeItem> recipes = recipeItemRepository.findByProductSizeId(ps.getId());
            for (RecipeItem r : recipes) {
                double factor = 1.0 + (r.getWastagePercent() != null ? r.getWastagePercent() / 100.0 : 0.0);
                double need = r.getQuantityRequired() * factor * itemReq.getQuantity();
                requiredIngredients.merge(r.getIngredient().getId(), need, Double::sum);
            }
        }

        BigDecimal discount = req.getDiscountAmount() != null ? req.getDiscountAmount() : BigDecimal.ZERO;
        BigDecimal finalAmount = totalAmount.subtract(discount).max(BigDecimal.ZERO);

        order.setTotalAmount(totalAmount);
        order.setDiscountAmount(discount);
        order.setFinalAmount(finalAmount);
        order.setListOrderDetails(details);
        Order savedOrder = orderRepository.save(order);

        // UC23: Khóa bi quan (Pessimistic Lock) & Tự động trừ tồn kho + Ghi tblStockTransaction
        for (Map.Entry<Long, Double> entry : requiredIngredients.entrySet()) {
            Long ingId = entry.getKey();
            Double needQty = entry.getValue();

            BranchInventory inv = inventoryRepository.findForUpdate(branch.getId(), ingId)
                    .orElseThrow(() -> new RuntimeException("Chi nhánh chưa khởi tạo tồn kho cho nguyên liệu ID: " + ingId));

            if (inv.getCurrentQuantity() < needQty) {
                throw new RuntimeException("Không đủ nguyên liệu '" + inv.getIngredient().getName() +
                        "' (Cần: " + Math.round(needQty) + " " + inv.getIngredient().getBaseUnit() +
                        ", Tồn: " + Math.round(inv.getCurrentQuantity()) + ")");
            }

            double newQty = inv.getCurrentQuantity() - needQty;
            inv.setCurrentQuantity(newQty);
            inv.setLastUpdated(LocalDateTime.now());
            inventoryRepository.save(inv);

            StockTransaction tx = new StockTransaction();
            tx.setBranch(branch);
            tx.setIngredient(inv.getIngredient());
            tx.setCreatedBy(cashier);
            tx.setReferenceCode(savedOrder.getOrderCode());
            tx.setTransactionType("ORDER_DEDUCT");
            tx.setQuantityChange(-needQty);
            tx.setBalanceAfter(newQty);
            tx.setNote("Tự động trừ kho khi thanh toán đơn " + savedOrder.getOrderCode());
            tx.setCreatedAt(LocalDateTime.now());
            stockTxRepository.save(tx);
        }

        // Lưu hóa đơn thanh toán
        Invoice invoice = new Invoice();
        invoice.setInvoiceCode("INV-" + savedOrder.getOrderCode().substring(4));
        invoice.setOrder(savedOrder);
        invoice.setCashier(cashier);
        invoice.setPaymentMethod(req.getPaymentMethod() != null ? req.getPaymentMethod() : "CASH");
        invoice.setPaidAmount(finalAmount);
        invoice.setPaidAt(LocalDateTime.now());
        invoiceRepository.save(invoice);

        // Cập nhật trạng thái khóa món nếu nguyên liệu chạm ngưỡng bằng 0
        syncProductAvailability(branch.getId());

        return savedOrder;
    }

    @Transactional
    public Order cancelOrder(Long orderId, String reason, Long staffId) {
        Order order = orderRepository.findById(orderId)
                .orElseThrow(() -> new RuntimeException("Không tìm thấy đơn hàng!"));
        if ("COMPLETED".equals(order.getStatus())) {
            throw new RuntimeException("Đơn hàng đã pha chế hoàn thành, không thể hủy!");
        }
        if ("CANCELLED".equals(order.getStatus())) {
            throw new RuntimeException("Đơn hàng này đã được hủy trước đó!");
        }

        Staff staff = (staffId != null) ? staffRepository.findById(staffId).orElse(null) : null;
        order.setStatus("CANCELLED");
        order.setCancelReason(reason != null && !reason.isBlank() ? reason : "Thu ngân hủy đơn");
        orderRepository.save(order);

        // UC23: Hoàn trả lại nguyên liệu đã trừ vào tồn kho chi nhánh
        Map<Long, Double> refundMap = new LinkedHashMap<>();
        for (OrderDetail od : order.getListOrderDetails()) {
            List<RecipeItem> recipes = recipeItemRepository.findByProductSizeId(od.getProductSize().getId());
            for (RecipeItem r : recipes) {
                double factor = 1.0 + (r.getWastagePercent() != null ? r.getWastagePercent() / 100.0 : 0.0);
                double qty = r.getQuantityRequired() * factor * od.getQuantity();
                refundMap.merge(r.getIngredient().getId(), qty, Double::sum);
            }
        }

        for (Map.Entry<Long, Double> entry : refundMap.entrySet()) {
            BranchInventory inv = inventoryRepository.findForUpdate(order.getBranch().getId(), entry.getKey())
                    .orElseThrow(() -> new RuntimeException("Lỗi dữ liệu tồn kho!"));
            double newQty = inv.getCurrentQuantity() + entry.getValue();
            inv.setCurrentQuantity(newQty);
            inv.setLastUpdated(LocalDateTime.now());
            inventoryRepository.save(inv);

            StockTransaction tx = new StockTransaction();
            tx.setBranch(order.getBranch());
            tx.setIngredient(inv.getIngredient());
            tx.setCreatedBy(staff);
            tx.setReferenceCode(order.getOrderCode());
            tx.setTransactionType("ORDER_REFUND");
            tx.setQuantityChange(entry.getValue());
            tx.setBalanceAfter(newQty);
            tx.setNote("Hoàn tồn kho do hủy đơn: " + order.getCancelReason());
            tx.setCreatedAt(LocalDateTime.now());
            stockTxRepository.save(tx);
        }

        syncProductAvailability(order.getBranch().getId());
        return order;
    }

    @Transactional
    public Order updateBaristaStatus(Long orderId, String nextStatus) {
        Order order = orderRepository.findById(orderId)
                .orElseThrow(() -> new RuntimeException("Không tìm thấy đơn hàng!"));
        if ("CANCELLED".equals(order.getStatus())) {
            throw new RuntimeException("Đơn hàng đã bị hủy!");
        }
        order.setStatus(nextStatus);
        return orderRepository.save(order);
    }

    public void syncProductAvailability(Long branchId) {
        List<BranchInventory> invList = inventoryRepository.findByBranchId(branchId);
        Map<Long, Double> stockMap = new HashMap<>();
        for (BranchInventory bi : invList) {
            stockMap.put(bi.getIngredient().getId(), bi.getCurrentQuantity());
        }

        List<Product> products = productRepository.findAll();
        for (Product p : products) {
            boolean canMake = true;
            for (ProductSize ps : p.getListSizes()) {
                for (RecipeItem r : ps.getListRecipeItems()) {
                    double avail = stockMap.getOrDefault(r.getIngredient().getId(), 0.0);
                    if (avail < r.getQuantityRequired()) {
                        canMake = false;
                        break;
                    }
                }
                if (!canMake) break;
            }
            p.setIsAvailable(canMake);
            productRepository.save(p);
        }
    }
}
