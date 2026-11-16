package vn.ptit.coffee.dto;
import lombok.Data;
import java.math.BigDecimal;
import java.time.LocalDate;
@Data
public class ImportItemRequest {
    private Long ingredientId;
    private Double importQuantity;
    private BigDecimal importPrice;
    private LocalDate expiryDate;
}
