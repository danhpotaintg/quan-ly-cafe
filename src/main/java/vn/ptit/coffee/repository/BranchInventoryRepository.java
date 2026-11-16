package vn.ptit.coffee.repository;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import vn.ptit.coffee.entity.BranchInventory;
import java.util.List;
import java.util.Optional;

public interface BranchInventoryRepository extends JpaRepository<BranchInventory, Long> {
    List<BranchInventory> findByBranchId(Long branchId);
    Optional<BranchInventory> findByBranchIdAndIngredientId(Long branchId, Long ingredientId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT bi FROM BranchInventory bi WHERE bi.branch.id = :branchId AND bi.ingredient.id = :ingredientId")
    Optional<BranchInventory> findForUpdate(@Param("branchId") Long branchId, @Param("ingredientId") Long ingredientId);
}
