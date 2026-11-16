package vn.ptit.coffee.repository;
import org.springframework.data.jpa.repository.JpaRepository;
import vn.ptit.coffee.entity.RecipeItem;
import java.util.List;
public interface RecipeItemRepository extends JpaRepository<RecipeItem, Long> {
    List<RecipeItem> findByProductSizeId(Long productSizeId);
    void deleteByProductSizeId(Long productSizeId);
}
