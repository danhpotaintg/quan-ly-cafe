package vn.ptit.coffee.repository;
import org.springframework.data.jpa.repository.JpaRepository;
import vn.ptit.coffee.entity.ImportReceipt;
import java.util.List;
public interface ImportReceiptRepository extends JpaRepository<ImportReceipt, Long> {
    List<ImportReceipt> findByBranchIdOrderByImportDateDesc(Long branchId);
}
