package vn.ptit.coffee.entity;

import jakarta.persistence.*;
import lombok.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "tblStockTransaction")
@Data @NoArgsConstructor @AllArgsConstructor
public class StockTransaction {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @ManyToOne
    @JoinColumn(name = "branch_id", nullable = false)
    private Branch branch;
    @ManyToOne
    @JoinColumn(name = "ingredient_id", nullable = false)
    private Ingredient ingredient;
    @ManyToOne
    @JoinColumn(name = "created_by")
    private Staff createdBy;
    @Column(name = "reference_code", nullable = false)
    private String referenceCode;
    @Column(name = "transaction_type", nullable = false)
    private String transactionType; // ORDER_DEDUCT, ORDER_REFUND, IMPORT, DISPOSAL
    @Column(name = "quantity_change", nullable = false)
    private Double quantityChange;
    @Column(name = "balance_after", nullable = false)
    private Double balanceAfter;
    private String note;
    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt = LocalDateTime.now();
}
