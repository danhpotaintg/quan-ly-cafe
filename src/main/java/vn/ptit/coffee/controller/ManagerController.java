package vn.ptit.coffee.controller;

import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import vn.ptit.coffee.dto.RecipeItemRequest;
import vn.ptit.coffee.entity.Order;
import vn.ptit.coffee.repository.*;
import vn.ptit.coffee.service.InventoryAndRecipeService;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/manager")
@RequiredArgsConstructor
public class ManagerController {
    private final ProductRepository productRepository;
    private final IngredientRepository ingredientRepository;
    private final BranchRepository branchRepository;
    private final OrderRepository orderRepository;
    private final CafeTableRepository tableRepository;
    private final InventoryAndRecipeService invService;

    @GetMapping("/dashboard")
    public ResponseEntity<?> getDashboard(@RequestParam(defaultValue = "1") Long branchId) {
        List<Order> orders = orderRepository.findByBranchIdOrderByCreatedAtDesc(branchId);
        BigDecimal revenue = orders.stream()
                .filter(o -> !"CANCELLED".equals(o.getStatus()))
                .map(Order::getFinalAmount)
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        long validCount = orders.stream().filter(o -> !"CANCELLED".equals(o.getStatus())).count();
        long cancelCount = orders.stream().filter(o -> "CANCELLED".equals(o.getStatus())).count();

        return ResponseEntity.ok(Map.of(
                "branches", branchRepository.findAll(),
                "tables", tableRepository.findByBranchId(branchId),
                "products", productRepository.findAll(),
                "ingredients", ingredientRepository.findAll(),
                "totalRevenue", revenue,
                "validOrders", validCount,
                "cancelledOrders", cancelCount
        ));
    }

    @PostMapping("/product-sizes/{sizeId}/recipes")
    public ResponseEntity<?> saveRecipes(@PathVariable Long sizeId, @RequestBody List<RecipeItemRequest> items) {
        return ResponseEntity.ok(invService.saveRecipesForSize(sizeId, items));
    }
}
