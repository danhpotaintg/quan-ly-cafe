package vn.ptit.coffee.controller;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import vn.ptit.coffee.dto.CreateProductRequest;
import vn.ptit.coffee.dto.RecipeItemRequest;
import vn.ptit.coffee.entity.Order;
import vn.ptit.coffee.entity.Product;
import vn.ptit.coffee.repository.*;
import vn.ptit.coffee.service.InventoryAndRecipeService;
import vn.ptit.coffee.service.ProductService;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/manager")
@RequiredArgsConstructor
public class ManagerController {
    private final ProductRepository productRepository;
    private final CategoryRepository categoryRepository;
    private final IngredientRepository ingredientRepository;
    private final BranchRepository branchRepository;
    private final OrderRepository orderRepository;
    private final CafeTableRepository tableRepository;
    private final InventoryAndRecipeService invService;
    private final ProductService productService;

    // Lấy danh sách tất cả chi nhánh trong hệ thống - Đào Đức Đông
    @GetMapping("/branches")
    public ResponseEntity<?> getAllBranches() {
        return ResponseEntity.ok(branchRepository.findAll());
    }

    // Lấy dữ liệu tổng quan dashboard theo chi nhánh, bao gồm doanh thu, đơn hàng, bàn và sản phẩm - Đào Đức Đông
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
                "categories", categoryRepository.findAllByOrderByDisplayOrderAsc(),
                "products", productRepository.findAll(),
                "ingredients", ingredientRepository.findAll(),
                "totalRevenue", revenue,
                "validOrders", validCount,
                "cancelledOrders", cancelCount
        ));
    }

    // Tạo sản phẩm mới trong hệ thống - Đào Đức Đông
    @PostMapping("/products")
    public ResponseEntity<?> createProduct(@Valid @RequestBody CreateProductRequest req) {
        Product created = productService.createProduct(req);
        return ResponseEntity.ok(created);
    }

    // Thay đổi trạng thái kinh doanh của sản phẩm - Đào Đức Đông
    @PatchMapping("/products/{id}/toggle-status")
    public ResponseEntity<?> toggleProductStatus(@PathVariable Long id) {
        return ResponseEntity.ok(productService.toggleAvailability(id));
    }

    // Lưu công thức nguyên liệu cho một kích cỡ sản phẩm - Nguyễn Khắc Thành Đạt
    @PostMapping("/product-sizes/{sizeId}/recipes")
    public ResponseEntity<?> saveRecipes(@PathVariable Long sizeId, @RequestBody List<RecipeItemRequest> items) {
        return ResponseEntity.ok(invService.saveRecipesForSize(sizeId, items));
    }
}
