package vn.ptit.coffee.entity;

import com.fasterxml.jackson.annotation.JsonBackReference;
import jakarta.persistence.*;
import lombok.*;

@Entity
@Table(name = "tblRecipeItem")
@Data @NoArgsConstructor @AllArgsConstructor
public class RecipeItem {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "product_size_id", nullable = false)
    @JsonBackReference
    private ProductSize productSize;
    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "ingredient_id", nullable = false)
    private Ingredient ingredient;
    @Column(name = "quantity_required", nullable = false)
    private Double quantityRequired;
    @Column(name = "wastage_percent", nullable = false)
    private Double wastagePercent = 0.0;
}
