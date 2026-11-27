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

    @GetMapping("/tables")
    public ResponseEntity<?> getPublicTables() {
        return ResponseEntity.ok(tableRepository.findAll());
    }

    @PostMapping("/orders/qr")
    public ResponseEntity<?> placeQrOrder(@RequestBody CreateOrderRequest req) {
        req.setOrderChannel("QR_TABLE");
        if (req.getPaymentMethod() == null) req.setPaymentMethod("VIETQR");
        return ResponseEntity.ok(orderService.createAndPayOrder(req, null));
    }

    @GetMapping("/orders/{id}")
    public ResponseEntity<?> trackOrder(@PathVariable Long id) {
        return ResponseEntity.ok(orderRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Không tìm thấy đơn hàng!")));
    }
}
