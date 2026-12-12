package vn.ptit.coffee.repository;
import org.springframework.data.jpa.repository.JpaRepository;
import vn.ptit.coffee.entity.CafeTable;
import java.util.List;
import java.util.Optional;

// Repository quản lý dữ liệu bàn tại các chi nhánh - Đào Đức Đông
public interface CafeTableRepository extends JpaRepository<CafeTable, Long> {

    // Tìm bàn theo mã QR để xác định bàn khách đang sử dụng - Đào Đức Đông
    Optional<CafeTable> findByQrToken(String qrToken);

    // Lấy danh sách bàn thuộc một chi nhánh - Đào Đức Đông
    List<CafeTable> findByBranchId(Long branchId);
}

