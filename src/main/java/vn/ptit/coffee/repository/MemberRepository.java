package vn.ptit.coffee.repository;
import org.springframework.data.jpa.repository.JpaRepository;
import vn.ptit.coffee.entity.Member;
import java.util.Optional;

// Repository quản lý dữ liệu thành viên - Đào Đức Đông
public interface MemberRepository extends JpaRepository<Member, Long> {

    // Tìm kiếm thành viên theo tên đăng nhập - Đào Đức Đông
    Optional<Member> findByUsername(String username);
}

