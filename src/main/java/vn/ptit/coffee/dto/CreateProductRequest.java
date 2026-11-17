package vn.ptit.coffee.dto;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.util.List;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class CreateProductRequest {
    private String code; // Có thể để trống để hệ thống tự động sinh

    @NotBlank(message = "Tên món không được để trống")
    private String name;

    @NotNull(message = "Danh mục món không được để trống")
    private Long categoryId;

    @NotNull(message = "Giá bán không được để trống")
    @DecimalMin(value = "0.0", message = "Giá bán cơ bản phải >= 0")
    private BigDecimal basePrice;

    private String description;
    private String imageUrl;
    private Boolean isAvailable = true;

    // Danh sách các kích cỡ (Phương án A)
    private List<ProductSizeDto> sizes;

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    public static class ProductSizeDto {
        @NotBlank(message = "Tên kích cỡ không được để trống")
        private String sizeName;

        @NotNull(message = "Giá chênh lệch kích cỡ không được để trống")
        private BigDecimal priceAdjustment = BigDecimal.ZERO;
    }
}
