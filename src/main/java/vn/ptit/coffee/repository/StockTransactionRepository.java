package vn.ptit.coffee.repository;
import org.springframework.data.jpa.repository.JpaRepository;
import vn.ptit.coffee.entity.StockTransaction;
import java.util.List;
public interface StockTransactionRepository extends JpaRepository<StockTransaction, Long> {
    List<StockTransaction> findTop50ByBranchIdOrderByCreatedAtDesc(Long branchId);
}
