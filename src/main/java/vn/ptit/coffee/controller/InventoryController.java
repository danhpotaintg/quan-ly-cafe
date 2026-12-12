package vn.ptit.coffee.controller;

import io.jsonwebtoken.Claims;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import vn.ptit.coffee.dto.CreateImportRequest;
import vn.ptit.coffee.repository.*;
import vn.ptit.coffee.service.InventoryAndRecipeService;

import java.util.Map;

@RestController
@RequestMapping("/api/inventory")
@RequiredArgsConstructor
public class InventoryController {
    private final BranchInventoryRepository inventoryRepository;
    private final IngredientRepository ingredientRepository;
    private final SupplierRepository supplierRepository;
    private final ImportReceiptRepository importReceiptRepository;
    private final StockTransactionRepository stockTxRepository;
    private final InventoryAndRecipeService invService;

    // Lấy tổng quan tồn kho, nguyên liệu, nhà cung cấp, phiếu nhập và lịch sử giao dịch theo chi nhánh - Nguyễn Khắc Thành Đạt
    @GetMapping("/overview")
    public ResponseEntity<?> getOverview(@RequestParam(defaultValue = "1") Long branchId) {
        return ResponseEntity.ok(Map.of(
                "inventories", inventoryRepository.findByBranchId(branchId),
                "ingredients", ingredientRepository.findAll(),
                "suppliers", supplierRepository.findAll(),
                "importReceipts", importReceiptRepository.findByBranchIdOrderByImportDateDesc(branchId),
                "transactions", stockTxRepository.findTop50ByBranchIdOrderByCreatedAtDesc(branchId)
        ));
    }

    // Tạo phiếu nhập kho và xác định nhân viên, chi nhánh thực hiện nhập kho - Nguyễn Khắc Thành Đạt
    @PostMapping("/import-receipts")
    public ResponseEntity<?> createImport(@RequestBody CreateImportRequest req, Authentication auth) {
        Claims claims = (Claims) auth.getCredentials();
        Long staffId = claims.get("memberId", Long.class);
        Long branchId = claims.get("branchId", Long.class);
        if (req.getBranchId() == null) req.setBranchId(branchId != null ? branchId : 1L);
        return ResponseEntity.ok(invService.createImportReceipt(req, staffId));
    }
}
