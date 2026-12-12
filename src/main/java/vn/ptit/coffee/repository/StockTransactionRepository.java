package vn.ptit.coffee.repository;
import org.springframework.data.jpa.repository.JpaRepository;
import vn.ptit.coffee.entity.StockTransaction;
import java.util.List;

// Repository quản lý lịch sử giao dịch kho nguyên liệu - Nguyễn Khắc Thành Đạt
public interface StockTransactionRepository extends JpaRepository<StockTransaction, Long> {

    // Lấy 50 giao dịch kho gần nhất của chi nhánh, sắp xếp theo thời gian mới nhất - Nguyễn Khắc Thành Đạt
    List<StockTransaction> findTop50ByBranchIdOrderByCreatedAtDesc(Long branchId);
}

