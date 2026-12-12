package vn.ptit.coffee.service;

import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.ptit.coffee.dto.CreateProductRequest;
import vn.ptit.coffee.dto.ProductDto;
import vn.ptit.coffee.entity.*;
import vn.ptit.coffee.repository.BranchInventoryRepository;
import vn.ptit.coffee.repository.CategoryRepository;
import vn.ptit.coffee.repository.ProductRepository;

import java.math.BigDecimal;
import java.text.Normalizer;
import java.util.*;
import java.util.regex.Pattern;

@Service
@RequiredArgsConstructor
public class ProductService {
    private final ProductRepository productRepository;
    private final CategoryRepository categoryRepository;
    private final BranchInventoryRepository inventoryRepository;

    // Tạo sản phẩm mới và khởi tạo các kích cỡ sản phẩm - Đào Đức Đông
    @Transactional
    public Product createProduct(CreateProductRequest req) {
        Category category = categoryRepository.findById(req.getCategoryId())
                .orElseThrow(() -> new RuntimeException("Danh mục không tồn tại!"));

        String code = req.getCode();
        if (code == null || code.trim().isEmpty()) {
            code = generateProductCode(category, req.getName());
        } else {
            code = code.trim().toUpperCase();
            if (productRepository.existsByCode(code)) {
                throw new RuntimeException("Mã món '" + code + "' đã tồn tại trong hệ thống!");
            }
        }

        Product product = new Product();
        product.setCategory(category);
        product.setCode(code);
        product.setName(req.getName().trim());
        product.setBasePrice(req.getBasePrice());
        product.setDescription(req.getDescription() != null && !req.getDescription().trim().isEmpty()
                ? req.getDescription().trim() : null);
        product.setImageUrl(req.getImageUrl() != null && !req.getImageUrl().trim().isEmpty()
                ? req.getImageUrl().trim() : null);
        product.setIsAvailable(req.getIsAvailable() != null ? req.getIsAvailable() : true);

        // Kích cỡ (Size - Phương án A)
        List<ProductSize> sizes = new ArrayList<>();
        if (req.getSizes() != null && !req.getSizes().isEmpty()) {
            for (CreateProductRequest.ProductSizeDto sDto : req.getSizes()) {
                if (sDto.getSizeName() != null && !sDto.getSizeName().trim().isEmpty()) {
                    ProductSize ps = new ProductSize();
                    ps.setProduct(product);
                    ps.setSizeName(sDto.getSizeName().trim().toUpperCase());
                    ps.setPriceAdjustment(sDto.getPriceAdjustment() != null ? sDto.getPriceAdjustment() : BigDecimal.ZERO);
                    sizes.add(ps);
                }
            }
        }

        // Nếu không có kích cỡ nào được chọn, mặc định khởi tạo 3 size chuẩn: S (+0), M (+6000), L (+10000)
        if (sizes.isEmpty()) {
            sizes.add(createSize(product, "S", BigDecimal.ZERO));
            sizes.add(createSize(product, "M", BigDecimal.valueOf(6000)));
            sizes.add(createSize(product, "L", BigDecimal.valueOf(10000)));
        }

        product.setListSizes(sizes);
        return productRepository.save(product);
    }

    // Thay đổi trạng thái kinh doanh của sản phẩm - Đào Đức Đông
    @Transactional
    public Product toggleAvailability(Long productId) {
        Product p = productRepository.findById(productId)
                .orElseThrow(() -> new RuntimeException("Món không tồn tại!"));
        p.setIsAvailable(!p.getIsAvailable());
        return productRepository.save(p);
    }

    // Kiểm tra khả năng kinh doanh của sản phẩm dựa trên tồn kho nguyên liệu tại chi nhánh - Nguyễn Khắc Thành Đạt
    public boolean isProductAvailableAtBranch(Product p, Long branchId) {
        if (!Boolean.TRUE.equals(p.getIsAvailable())) {
            return false;
        }
        if (branchId == null) {
            return true;
        }

        List<BranchInventory> invList = inventoryRepository.findByBranchId(branchId);
        if (invList == null || invList.isEmpty()) {
            return false;
        }

        Map<Long, Double> stockMap = new HashMap<>();
        for (BranchInventory bi : invList) {
            stockMap.put(bi.getIngredient().getId(), bi.getCurrentQuantity() != null ? bi.getCurrentQuantity() : 0.0);
        }

        boolean hasAnyStock = stockMap.values().stream().anyMatch(q -> q > 0);
        if (!hasAnyStock) {
            return false;
        }

        List<ProductSize> sizes = p.getListSizes();
        boolean hasRecipe = false;
        if (sizes != null) {
            for (ProductSize ps : sizes) {
                if (ps.getListRecipeItems() != null && !ps.getListRecipeItems().isEmpty()) {
                    hasRecipe = true;
                    break;
                }
            }
        }

        if (hasRecipe) {
            boolean canMakeAtLeastOneSize = false;
            for (ProductSize ps : sizes) {
                if (ps.getListRecipeItems() == null || ps.getListRecipeItems().isEmpty()) {
                    continue;
                }
                boolean sizeOk = true;
                for (RecipeItem r : ps.getListRecipeItems()) {
                    double factor = 1.0 + (r.getWastagePercent() != null ? r.getWastagePercent() / 100.0 : 0.0);
                    double need = r.getQuantityRequired() * factor;
                    double available = stockMap.getOrDefault(r.getIngredient().getId(), 0.0);
                    if (available < need) {
                        sizeOk = false;
                        break;
                    }
                }
                if (sizeOk) {
                    canMakeAtLeastOneSize = true;
                    break;
                }
            }
            return canMakeAtLeastOneSize;
        } else {
            for (BranchInventory bi : invList) {
                String code = bi.getIngredient().getCode();
                if ("ING-LY500".equalsIgnoreCase(code) && (bi.getCurrentQuantity() == null || bi.getCurrentQuantity() <= 0)) {
                    return false;
                }
            }
            String catName = (p.getCategory() != null && p.getCategory().getName() != null)
                    ? p.getCategory().getName().toLowerCase() : "";
            if (catName.contains("cà phê") || catName.contains("ca phe") || catName.contains("coffee")) {
                Double cafeStock = null;
                for (BranchInventory bi : invList) {
                    if ("ING-CAFE".equalsIgnoreCase(bi.getIngredient().getCode())) {
                        cafeStock = bi.getCurrentQuantity();
                        break;
                    }
                }
                if (cafeStock == null || cafeStock <= 0) return false;
            } else if (catName.contains("trà") || catName.contains("tra") || catName.contains("tea")) {
                Double teaStock = null;
                for (BranchInventory bi : invList) {
                    if ("ING-TRADAO".equalsIgnoreCase(bi.getIngredient().getCode())) {
                        teaStock = bi.getCurrentQuantity();
                        break;
                    }
                }
                if (teaStock == null || teaStock <= 0) return false;
            }
            return true;
        }
    }

    // Lấy danh sách sản phẩm kèm trạng thái khả dụng tại chi nhánh - Đào Đức Đông
    public List<ProductDto> getProductsForBranch(Long branchId) {
        List<Product> products = productRepository.findAll();
        List<ProductDto> dtos = new ArrayList<>();
        for (Product p : products) {
            boolean availableAtBranch = isProductAvailableAtBranch(p, branchId);
            ProductDto dto = new ProductDto();
            dto.setId(p.getId());
            dto.setCategory(p.getCategory());
            dto.setCode(p.getCode());
            dto.setName(p.getName());
            dto.setBasePrice(p.getBasePrice());
            dto.setDescription(p.getDescription());
            dto.setImageUrl(p.getImageUrl());
            dto.setIsAvailable(availableAtBranch);

            List<ProductDto.ProductSizeDto> sizeDtos = new ArrayList<>();
            if (p.getListSizes() != null) {
                for (ProductSize ps : p.getListSizes()) {
                    sizeDtos.add(new ProductDto.ProductSizeDto(ps.getId(), ps.getSizeName(), ps.getPriceAdjustment()));
                }
            }
            dto.setListSizes(sizeDtos);
            dtos.add(dto);
        }
        return dtos;
    }

    // Tự động sinh mã sản phẩm dựa trên danh mục và tên sản phẩm - Đào Đức Đông
    public String generateProductCode(Category category, String productName) {
        String prefix = "SP";
        if (category != null && category.getName() != null) {
            String catName = removeDiacritics(category.getName()).toLowerCase();
            if (catName.contains("ca phe") || catName.contains("cafe") || catName.contains("coffee")) {
                prefix = "CF";
            } else if (catName.contains("tra") || catName.contains("tea")) {
                prefix = "TR";
            } else if (catName.contains("da xay") || catName.contains("sinh to") || catName.contains("smoothie")) {
                prefix = "DX";
            } else if (catName.contains("banh") || catName.contains("cake")) {
                prefix = "BM";
            } else if (catName.contains("nuoc ep") || catName.contains("juice")) {
                prefix = "NE";
            } else {
                String[] words = catName.trim().split("\\s+");
                if (words.length >= 2) {
                    prefix = ("" + words[0].charAt(0) + words[1].charAt(0)).toUpperCase();
                } else if (words.length == 1 && words[0].length() >= 2) {
                    prefix = words[0].substring(0, 2).toUpperCase();
                }
            }
        }

        String cleanName = removeDiacritics(productName != null ? productName : "").toUpperCase();
        if (prefix.equals("CF") && cleanName.startsWith("CA PHE ")) {
            cleanName = cleanName.substring(7).trim();
        } else if (prefix.equals("TR") && cleanName.startsWith("TRA ")) {
            cleanName = cleanName.substring(4).trim();
        } else if (prefix.equals("DX") && cleanName.startsWith("DA XAY ")) {
            cleanName = cleanName.substring(7).trim();
        }

        cleanName = cleanName.replaceAll("[^A-Z0-9]", "");
        if (cleanName.isEmpty()) {
            cleanName = "MON";
        }
        if (cleanName.length() > 20) {
            cleanName = cleanName.substring(0, 20);
        }

        String baseCode = prefix + "-" + cleanName;
        String finalCode = baseCode;
        int counter = 1;
        while (productRepository.existsByCode(finalCode)) {
            finalCode = baseCode + counter;
            if (finalCode.length() > 30) {
                finalCode = baseCode.substring(0, 30 - String.valueOf(counter).length()) + counter;
            }
            counter++;
        }
        return finalCode;
    }

    // Khởi tạo đối tượng kích cỡ sản phẩm - Đào Đức Đông
    private ProductSize createSize(Product product, String name, BigDecimal adjustment) {
        ProductSize ps = new ProductSize();
        ps.setProduct(product);
        ps.setSizeName(name);
        ps.setPriceAdjustment(adjustment);
        return ps;
    }

    // Loại bỏ dấu tiếng Việt khỏi chuỗi - Đào Đức Đông
    private String removeDiacritics(String str) {
        if (str == null) return "";
        String nfd = Normalizer.normalize(str, Normalizer.Form.NFD);
        Pattern pattern = Pattern.compile("\\p{InCombiningDiacriticalMarks}+");
        return pattern.matcher(nfd).replaceAll("").replace('đ', 'd').replace('Đ', 'D');
    }
}
