package vn.ptit.coffee.repository;
import org.springframework.data.jpa.repository.JpaRepository;
import vn.ptit.coffee.entity.Member;
import java.util.Optional;
public interface MemberRepository extends JpaRepository<Member, Long> {
    Optional<Member> findByUsername(String username);
}
