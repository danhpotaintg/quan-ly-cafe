package vn.ptit.coffee.entity;

import com.fasterxml.jackson.annotation.JsonBackReference;
import jakarta.persistence.*;
import lombok.*;
import java.math.BigDecimal;
import java.time.LocalDate;

@Entity
@Table(name = "tblImportReceiptDetail")
@Data @NoArgsConstructor @AllArgsConstructor
public class ImportReceiptDetail {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @ManyToOne
    @JoinColumn(name = "import_receipt_id", nullable = false)
    @JsonBackReference
    private ImportReceipt importReceipt;
    @ManyToOne
    @JoinColumn(name = "ingredient_id", nullable = false)
    private Ingredient ingredient;
    @Column(name = "import_quantity", nullable = false)
    private Double importQuantity;
    @Column(name = "converted_base_qty", nullable = false)
    private Double convertedBaseQty;
    @Column(name = "import_price", nullable = false)
    private BigDecimal importPrice;
    @Column(name = "expiry_date")
    private LocalDate expiryDate;
}
