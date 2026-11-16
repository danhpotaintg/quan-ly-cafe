package vn.ptit.coffee.entity;

import com.fasterxml.jackson.annotation.JsonBackReference;
import jakarta.persistence.*;
import lombok.*;
import java.math.BigDecimal;

@Entity
@Table(name = "tblOrderDetail")
@Data @NoArgsConstructor @AllArgsConstructor
public class OrderDetail {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "order_id", nullable = false)
    @JsonBackReference
    private Order order;
    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "product_size_id", nullable = false)
    private ProductSize productSize;
    @Column(nullable = false)
    private Integer quantity;
    @Column(name = "unit_price", nullable = false)
    private BigDecimal unitPrice;
    @Column(name = "sugar_level")
    private String sugarLevel;
    @Column(name = "ice_level")
    private String iceLevel;
    private String note;

    @Transient
    public String getProductName() {
        return productSize != null && productSize.getProduct() != null
                ? productSize.getProduct().getName() + " (Size " + productSize.getSizeName() + ")"
                : "";
    }
}
