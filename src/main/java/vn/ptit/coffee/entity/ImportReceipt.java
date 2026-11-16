package vn.ptit.coffee.entity;

import com.fasterxml.jackson.annotation.JsonManagedReference;
import jakarta.persistence.*;
import lombok.*;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "tblImportReceipt")
@Data @NoArgsConstructor @AllArgsConstructor
public class ImportReceipt {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(name = "receipt_code", nullable = false, unique = true)
    private String receiptCode;
    @ManyToOne
    @JoinColumn(name = "branch_id", nullable = false)
    private Branch branch;
    @ManyToOne
    @JoinColumn(name = "supplier_id", nullable = false)
    private Supplier supplier;
    @ManyToOne
    @JoinColumn(name = "storekeeper_id", nullable = false)
    private Staff storekeeper;
    @Column(name = "total_cost_import", nullable = false)
    private BigDecimal totalCostImport;
    @Column(name = "import_date", nullable = false)
    private LocalDateTime importDate = LocalDateTime.now();

    @OneToMany(mappedBy = "importReceipt", cascade = CascadeType.ALL)
    @JsonManagedReference
    private List<ImportReceiptDetail> listImportDetails = new ArrayList<>();
}
