package vn.ptit.coffee.dto;
import lombok.Data;
@Data
public class RecipeItemRequest {
    private Long ingredientId;
    private Double quantityRequired;
    private Double wastagePercent;
}
