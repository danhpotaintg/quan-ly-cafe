package vn.ptit.coffee.controller;

import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import vn.ptit.coffee.dto.CreateOrderRequest;
import vn.ptit.coffee.entity.CafeTable;
import vn.ptit.coffee.repository.*;
import vn.ptit.coffee.service.OrderService;
import vn.ptit.coffee.service.ProductService;

import java.util.Map;

@RestController
@RequestMapping("/api/public")
@RequiredArgsConstructor
public class PublicQrController {
    private final CafeTableRepository tableRepository;
    private final CategoryRepository categoryRepository;
    private final ProductRepository productRepository;
    private final OrderRepository orderRepository;
    private final OrderService orderService;
    private final ProductService productService;

    // Lấy thông tin bàn, danh mục và danh sách sản phẩm khi khách hàng quét mã QR - Đào Đức Đông
    @GetMapping("/menu")
    public ResponseEntity<?> getMenuByQr(@RequestParam(defaultValue = "QR-HD01-T08") String qrToken) {
        CafeTable table = tableRepository.findByQrToken(qrToken)
                .orElseThrow(() -> new RuntimeException("Mã QR bàn không khả dụng!"));
        return ResponseEntity.ok(Map.of(
                "table", table,
                "categories", categoryRepository.findAllByOrderByDisplayOrderAsc(),
                "products", productService.getProductsForBranch(table.getBranch().getId())
        ));
    }

    // Lấy danh sách tất cả bàn để cung cấp thông tin bàn cho giao diện công khai - Đào Đức Đông
    @GetMapping("/tables")
    public ResponseEntity<?> getPublicTables() {
        return ResponseEntity.ok(tableRepository.findAll());
    }

    // Tiếp nhận đơn hàng do khách đặt qua mã QR và thiết lập phương thức thanh toán mặc định - Đào Đức Đông
    @PostMapping("/orders/qr")
    public ResponseEntity<?> placeQrOrder(@RequestBody CreateOrderRequest req) {
        req.setOrderChannel("QR_TABLE");
        if (req.getPaymentMethod() == null) req.setPaymentMethod("VIETQR");
        return ResponseEntity.ok(orderService.createAndPayOrder(req, null));
    }

    // Tra cứu thông tin và trạng thái đơn hàng thông qua mã đơn hàng - Đào Đức Đông
    @GetMapping("/orders/{id}")
    public ResponseEntity<?> trackOrder(@PathVariable Long id) {
        return ResponseEntity.ok(orderRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Không tìm thấy đơn hàng!")));
    }
}
