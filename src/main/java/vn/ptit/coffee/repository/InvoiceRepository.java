package vn.ptit.coffee.repository;
import org.springframework.data.jpa.repository.JpaRepository;
import vn.ptit.coffee.entity.Invoice;
public interface InvoiceRepository extends JpaRepository<Invoice, Long> {}
