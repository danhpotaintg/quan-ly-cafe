package vn.ptit.coffee.entity;

import jakarta.persistence.*;
import lombok.*;

@Entity
@Table(name = "tblMember")
@Inheritance(strategy = InheritanceType.JOINED)
@Data @NoArgsConstructor @AllArgsConstructor
public class Member {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(nullable = false, unique = true)
    private String username;
    @Column(name = "password_hash", nullable = false)
    private String passwordHash;
    @Column(name = "full_name", nullable = false)
    private String fullName;
    private String phone;
    private String email;
    @Column(nullable = false)
    private String role; // MANAGER, CASHIER, BARISTA, STOREKEEPER, CUSTOMER
    @Column(nullable = false)
    private Boolean active = true;
}
