package vn.ptit.coffee.entity;

import jakarta.persistence.*;
import lombok.*;

@Entity
@Table(name = "tblBranch")
@Data @NoArgsConstructor @AllArgsConstructor
public class Branch {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(nullable = false, unique = true)
    private String code;
    @Column(nullable = false)
    private String name;
    @Column(nullable = false)
    private String address;
    private String phone;
    @Column(nullable = false)
    private Boolean status = true;
}
