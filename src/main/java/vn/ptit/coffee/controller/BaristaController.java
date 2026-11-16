package vn.ptit.coffee.controller;

import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import vn.ptit.coffee.repository.OrderRepository;
import vn.ptit.coffee.service.OrderService;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/barista")
@RequiredArgsConstructor
public class BaristaController {
    private final OrderRepository orderRepository;
    private final OrderService orderService;

    @GetMapping("/orders")
    public ResponseEntity<?> getQueueOrders(@RequestParam(defaultValue = "1") Long branchId) {
        return ResponseEntity.ok(orderRepository.findByBranchIdAndStatusInOrderByCreatedAtAsc(
                branchId, List.of("PAID_WAITING", "PREPARING")
        ));
    }

    @PatchMapping("/orders/{id}/status")
    public ResponseEntity<?> updateStatus(@PathVariable Long id, @RequestBody Map<String, String> body) {
        return ResponseEntity.ok(orderService.updateBaristaStatus(id, body.get("status")));
    }
}
