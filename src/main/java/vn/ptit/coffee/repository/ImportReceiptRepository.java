package vn.ptit.coffee.repository;
import org.springframework.data.jpa.repository.JpaRepository;
import vn.ptit.coffee.entity.ImportReceipt;
import java.util.List;

// Repository quản lý dữ liệu phiếu nhập kho - Nguyễn Khắc Thành Đạt
public interface ImportReceiptRepository extends JpaRepository<ImportReceipt, Long> {

    // Lấy danh sách phiếu nhập kho của chi nhánh và sắp xếp theo ngày nhập mới nhất - Nguyễn Khắc Thành Đạt
    List<ImportReceipt> findByBranchIdOrderByImportDateDesc(Long branchId);
}

