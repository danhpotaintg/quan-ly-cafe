package vn.ptit.coffee.repository;
import org.springframework.data.jpa.repository.JpaRepository;
import vn.ptit.coffee.entity.Ingredient;
public interface IngredientRepository extends JpaRepository<Ingredient, Long> {}
