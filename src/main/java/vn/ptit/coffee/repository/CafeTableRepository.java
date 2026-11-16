package vn.ptit.coffee.repository;
import org.springframework.data.jpa.repository.JpaRepository;
import vn.ptit.coffee.entity.CafeTable;
import java.util.List;
import java.util.Optional;
public interface CafeTableRepository extends JpaRepository<CafeTable, Long> {
    Optional<CafeTable> findByQrToken(String qrToken);
    List<CafeTable> findByBranchId(Long branchId);
}
