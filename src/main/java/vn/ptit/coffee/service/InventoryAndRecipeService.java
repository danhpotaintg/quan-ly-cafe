package vn.ptit.coffee.service;

import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.ptit.coffee.dto.CreateImportRequest;
import vn.ptit.coffee.dto.ImportItemRequest;
import vn.ptit.coffee.dto.RecipeItemRequest;
import vn.ptit.coffee.entity.*;
import vn.ptit.coffee.repository.*;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.*;

@Service
@RequiredArgsConstructor
public class InventoryAndRecipeService {

    private final RecipeItemRepository recipeItemRepository;
    private final ProductSizeRepository productSizeRepository;
    private final IngredientRepository ingredientRepository;
    private final BranchRepository branchRepository;
    private final SupplierRepository supplierRepository;
    private final StaffRepository staffRepository;
    private final ImportReceiptRepository importReceiptRepository;
    private final BranchInventoryRepository inventoryRepository;
    private final StockTransactionRepository stockTxRepository;
    private final OrderService orderService;

    // Lưu công thức nguyên liệu cho một kích cỡ sản phẩm - Nguyễn Khắc Thành Đạt
    @Transactional
    public List<RecipeItem> saveRecipesForSize(Long productSizeId, List<RecipeItemRequest> items) {

        // Tìm kích cỡ sản phẩm cần thiết lập công thức
        ProductSize ps = productSizeRepository.findById(productSizeId)
                .orElseThrow(() -> new RuntimeException("Không tìm thấy kích cỡ món!"));

        // Kiểm tra định lượng phải lớn hơn 0 và không được trùng nguyên liệu
        Set<Long> seenIng = new HashSet<>();
        for (RecipeItemRequest req : items) {
            if (req.getQuantityRequired() == null || req.getQuantityRequired() <= 0) {
                throw new RuntimeException("Định lượng nguyên liệu phải lớn hơn 0!");
            }
            if (!seenIng.add(req.getIngredientId())) {
                throw new RuntimeException("Không được khai báo trùng nguyên liệu trong cùng 1 kích cỡ!");
            }
        }

        // Xóa công thức cũ và lưu lại danh sách công thức mới
        recipeItemRepository.deleteByProductSizeId(productSizeId);
        List<RecipeItem> saved = new ArrayList<>();
        for (RecipeItemRequest req : items) {
            Ingredient ing = ingredientRepository.findById(req.getIngredientId())
                    .orElseThrow(() -> new RuntimeException("Nguyên liệu không tồn tại!"));

            // Tạo và lưu chi tiết định lượng nguyên liệu
            RecipeItem ri = new RecipeItem();
            ri.setProductSize(ps);
            ri.setIngredient(ing);
            ri.setQuantityRequired(req.getQuantityRequired());
            ri.setWastagePercent(req.getWastagePercent() != null ? req.getWastagePercent() : 0.0);
            saved.add(recipeItemRepository.save(ri));
        }
        return saved;
    }

    // Tạo phiếu nhập kho và cập nhật số lượng nguyên liệu tại chi nhánh - Nguyễn Khắc Thành Đạt
    @Transactional
    public ImportReceipt createImportReceipt(CreateImportRequest req, Long storekeeperId) {

        // Kiểm tra phiếu nhập phải có ít nhất một nguyên liệu
        if (req.getItems() == null || req.getItems().isEmpty()) {
            throw new RuntimeException("Phiếu nhập kho phải có ít nhất 1 nguyên liệu!");
        }

        // Tìm chi nhánh, nhà cung cấp và nhân viên thủ kho
        Branch branch = branchRepository.findById(req.getBranchId() != null ? req.getBranchId() : 1L)
                .orElseThrow(() -> new RuntimeException("Không tìm thấy chi nhánh!"));
        Supplier supplier = supplierRepository.findById(req.getSupplierId() != null ? req.getSupplierId() : 1L)
                .orElseThrow(() -> new RuntimeException("Không tìm thấy nhà cung cấp!"));
        Staff storekeeper = staffRepository.findById(storekeeperId)
                .orElseThrow(() -> new RuntimeException("Không tìm thấy thông tin thủ kho!"));

        // Khởi tạo phiếu nhập với mã phiếu, chi nhánh, nhà cung cấp và người lập
        ImportReceipt receipt = new ImportReceipt();
        receipt.setReceiptCode("IMP-" + LocalDateTime.now().format(DateTimeFormatter.ofPattern("yyMMddHHmmss")));
        receipt.setBranch(branch);
        receipt.setSupplier(supplier);
        receipt.setStorekeeper(storekeeper);
        receipt.setImportDate(LocalDateTime.now());

        // Khởi tạo tổng tiền nhập và danh sách chi tiết phiếu nhập
        BigDecimal totalCost = BigDecimal.ZERO;
        List<ImportReceiptDetail> details = new ArrayList<>();

        for (ImportItemRequest item : req.getItems()) {

            // Kiểm tra số lượng nhập và hạn sử dụng nguyên liệu
            if (item.getImportQuantity() == null || item.getImportQuantity() <= 0) {
                throw new RuntimeException("Số lượng nhập phải lớn hơn 0!");
            }
            if (item.getExpiryDate() != null && !item.getExpiryDate().isAfter(LocalDate.now())) {
                throw new RuntimeException("Nguyên liệu có hạn sử dụng không hợp lệ (đã hết hạn)!");
            }

            // Tìm nguyên liệu cần nhập kho
            Ingredient ing = ingredientRepository.findById(item.getIngredientId())
                    .orElseThrow(() -> new RuntimeException("Nguyên liệu không tồn tại!"));

            // Quy đổi số lượng nhập sang đơn vị lưu trữ cơ bản
            double convertedBaseQty = item.getImportQuantity() * ing.getConversionRate();

            // Tính thành tiền của từng nguyên liệu và cộng vào tổng chi phí nhập
            BigDecimal lineCost = item.getImportPrice() != null
                    ? item.getImportPrice().multiply(BigDecimal.valueOf(item.getImportQuantity()))
                    : BigDecimal.ZERO;
            totalCost = totalCost.add(lineCost);

            // Tạo chi tiết phiếu nhập cho từng nguyên liệu
            ImportReceiptDetail detail = new ImportReceiptDetail();
            detail.setImportReceipt(receipt);
            detail.setIngredient(ing);
            detail.setImportQuantity(item.getImportQuantity());
            detail.setConvertedBaseQty(convertedBaseQty);
            detail.setImportPrice(item.getImportPrice() != null ? item.getImportPrice() : BigDecimal.ZERO);
            detail.setExpiryDate(item.getExpiryDate());
            details.add(detail);

            // Cộng số lượng nguyên liệu vừa nhập vào tồn kho chi nhánh
            BranchInventory inv = inventoryRepository.findForUpdate(branch.getId(), ing.getId())
                    .orElseGet(() -> {
                        BranchInventory bi = new BranchInventory();
                        bi.setBranch(branch);
                        bi.setIngredient(ing);
                        bi.setCurrentQuantity(0.0);
                        return bi;
                    });
            double newQty = inv.getCurrentQuantity() + convertedBaseQty;
            inv.setCurrentQuantity(newQty);
            inv.setLastUpdated(LocalDateTime.now());
            inventoryRepository.save(inv);

            // Ghi nhận lịch sử giao dịch nhập kho
            StockTransaction tx = new StockTransaction();
            tx.setBranch(branch);
            tx.setIngredient(ing);
            tx.setCreatedBy(storekeeper);
            tx.setReferenceCode(receipt.getReceiptCode());
            tx.setTransactionType("IMPORT");
            tx.setQuantityChange(convertedBaseQty);
            tx.setBalanceAfter(newQty);
            tx.setNote("Nhập " + item.getImportQuantity() + " " + ing.getConversionUnit()
                    + " (+" + convertedBaseQty + " " + ing.getBaseUnit() + ")");
            tx.setCreatedAt(LocalDateTime.now());
            stockTxRepository.save(tx);
        }

        // Cập nhật tổng chi phí và danh sách chi tiết, sau đó lưu phiếu nhập kho
        receipt.setTotalCostImport(totalCost);
        receipt.setListImportDetails(details);
        ImportReceipt saved = importReceiptRepository.save(receipt);

        // Đồng bộ trạng thái kinh doanh của sản phẩm sau khi nhập thêm nguyên liệu - Đào Đức Đông
        orderService.syncProductAvailability(branch.getId());
        return saved;
    }
}