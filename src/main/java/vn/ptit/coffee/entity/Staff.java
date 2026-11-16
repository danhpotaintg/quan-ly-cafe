package vn.ptit.coffee.entity;

import jakarta.persistence.*;
import lombok.*;

@Entity
@Table(name = "tblStaff")
@PrimaryKeyJoinColumn(name = "member_id")
@Data @EqualsAndHashCode(callSuper = true)
@NoArgsConstructor @AllArgsConstructor
public class Staff extends Member {
    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "branch_id")
    private Branch branch;
    @Column(nullable = false)
    private String position;
    @Column(name = "station_code")
    private String stationCode;
}
