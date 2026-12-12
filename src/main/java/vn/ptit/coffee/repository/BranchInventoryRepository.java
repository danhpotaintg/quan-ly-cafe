package vn.ptit.coffee.repository;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import vn.ptit.coffee.entity.BranchInventory;
import java.util.List;
import java.util.Optional;

// Repository quản lý dữ liệu tồn kho nguyên liệu tại các chi nhánh - Nguyễn Khắc Thành Đạt
public interface BranchInventoryRepository extends JpaRepository<BranchInventory, Long> {

    // Lấy danh sách tồn kho nguyên liệu theo chi nhánh - Nguyễn Khắc Thành Đạt
    List<BranchInventory> findByBranchId(Long branchId);

    // Tìm tồn kho của một nguyên liệu cụ thể tại chi nhánh - Nguyễn Khắc Thành Đạt
    Optional<BranchInventory> findByBranchIdAndIngredientId(Long branchId, Long ingredientId);

    // Khóa bản ghi tồn kho để tránh nhiều giao dịch cập nhật đồng thời gây sai lệch số lượng - Nguyễn Khắc Thành Đạt
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT bi FROM BranchInventory bi WHERE bi.branch.id = :branchId AND bi.ingredient.id = :ingredientId")
    Optional<BranchInventory> findForUpdate(@Param("branchId") Long branchId, @Param("ingredientId") Long ingredientId);
}
