package vn.ptit.coffee.entity;

import jakarta.persistence.*;
import lombok.*;

@Entity
@Table(name = "tblCafeTable")
@Data @NoArgsConstructor @AllArgsConstructor
public class CafeTable {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "branch_id", nullable = false)
    private Branch branch;
    @Column(name = "table_name", nullable = false)
    private String tableName;
    @Column(name = "qr_token", nullable = false, unique = true)
    private String qrToken;
    @Column(nullable = false)
    private String status = "AVAILABLE";
}
