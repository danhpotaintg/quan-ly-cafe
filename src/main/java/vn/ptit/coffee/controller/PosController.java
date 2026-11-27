package vn.ptit.coffee.controller;

import io.jsonwebtoken.Claims;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import vn.ptit.coffee.dto.CreateOrderRequest;
import vn.ptit.coffee.repository.*;
import vn.ptit.coffee.service.OrderService;
import vn.ptit.coffee.service.ProductService;

import java.util.Map;

@RestController
@RequestMapping("/api/pos")
@RequiredArgsConstructor
public class PosController {
    private final CategoryRepository categoryRepository;
    private final ProductRepository productRepository;
    private final CafeTableRepository tableRepository;
    private final OrderRepository orderRepository;
    private final OrderService orderService;
    private final ProductService productService;

    @GetMapping("/init")
    public ResponseEntity<?> getPosData(@RequestParam(defaultValue = "1") Long branchId) {
        return ResponseEntity.ok(Map.of(
                "categories", categoryRepository.findAllByOrderByDisplayOrderAsc(),
                "products", productService.getProductsForBranch(branchId),
                "tables", tableRepository.findByBranchId(branchId),
                "orders", orderRepository.findByBranchIdOrderByCreatedAtDesc(branchId)
        ));
    }

    @PostMapping("/orders")
    public ResponseEntity<?> createPosOrder(@RequestBody CreateOrderRequest req, Authentication auth) {
        Claims claims = (Claims) auth.getCredentials();
        Long staffId = claims.get("memberId", Long.class);
        Long branchId = claims.get("branchId", Long.class);
        if (req.getBranchId() == null) req.setBranchId(branchId != null ? branchId : 1L);
        req.setOrderChannel("POS");
        return ResponseEntity.ok(orderService.createAndPayOrder(req, staffId));
    }

    @PostMapping("/orders/{id}/cancel")
    public ResponseEntity<?> cancelOrder(@PathVariable Long id, @RequestBody Map<String, String> body, Authentication auth) {
        Claims claims = (Claims) auth.getCredentials();
        Long staffId = claims.get("memberId", Long.class);
        return ResponseEntity.ok(orderService.cancelOrder(id, body.get("reason"), staffId));
    }
}
