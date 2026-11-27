package vn.ptit.coffee.dto;

import lombok.*;
import vn.ptit.coffee.entity.Category;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class ProductDto {
    private Long id;
    private Category category;
    private String code;
    private String name;
    private BigDecimal basePrice;
    private String description;
    private String imageUrl;
    private Boolean isAvailable;
    private List<ProductSizeDto> listSizes = new ArrayList<>();

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    public static class ProductSizeDto {
        private Long id;
        private String sizeName;
        private BigDecimal priceAdjustment;
    }
}
