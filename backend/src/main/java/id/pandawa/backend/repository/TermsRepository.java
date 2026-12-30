package id.pandawa.backend.repository;

import org.springframework.data.jpa.repository.JpaRepository;

import id.pandawa.backend.model.Terms;
import id.pandawa.backend.model.TermsKind;

public interface TermsRepository extends JpaRepository<Terms, TermsKind> {
}
