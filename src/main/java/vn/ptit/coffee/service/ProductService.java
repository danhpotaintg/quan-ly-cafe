package vn.ptit.coffee.service;

import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.ptit.coffee.dto.CreateProductRequest;
import vn.ptit.coffee.entity.Category;
import vn.ptit.coffee.entity.Product;
import vn.ptit.coffee.entity.ProductSize;
import vn.ptit.coffee.repository.CategoryRepository;
import vn.ptit.coffee.repository.ProductRepository;

import java.math.BigDecimal;
import java.text.Normalizer;
import java.util.ArrayList;
import java.util.List;
import java.util.regex.Pattern;

@Service
@RequiredArgsConstructor
public class ProductService {
    private final ProductRepository productRepository;
    private final CategoryRepository categoryRepository;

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

    @Transactional
    public Product toggleAvailability(Long productId) {
        Product p = productRepository.findById(productId)
                .orElseThrow(() -> new RuntimeException("Món không tồn tại!"));
        p.setIsAvailable(!p.getIsAvailable());
        return productRepository.save(p);
    }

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

    private ProductSize createSize(Product product, String name, BigDecimal adjustment) {
        ProductSize ps = new ProductSize();
        ps.setProduct(product);
        ps.setSizeName(name);
        ps.setPriceAdjustment(adjustment);
        return ps;
    }

    private String removeDiacritics(String str) {
        if (str == null) return "";
        String nfd = Normalizer.normalize(str, Normalizer.Form.NFD);
        Pattern pattern = Pattern.compile("\\p{InCombiningDiacriticalMarks}+");
        return pattern.matcher(nfd).replaceAll("").replace('đ', 'd').replace('Đ', 'D');
    }
}
