package vn.ptit.coffee.dto;
import lombok.Data;
@Data
public class OrderItemRequest {
    private Long productSizeId;
    private Integer quantity;
    private String sugarLevel;
    private String iceLevel;
    private String note;
}
