package vn.ptit.coffee.repository;
import org.springframework.data.jpa.repository.JpaRepository;
import vn.ptit.coffee.entity.Order;
import java.util.List;
public interface OrderRepository extends JpaRepository<Order, Long> {
    List<Order> findByBranchIdOrderByCreatedAtDesc(Long branchId);
    List<Order> findByBranchIdAndStatusInOrderByCreatedAtAsc(Long branchId, List<String> statuses);
}
