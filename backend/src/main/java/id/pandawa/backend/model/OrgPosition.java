package id.pandawa.backend.model;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

import jakarta.persistence.CascadeType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.OneToMany;
import jakarta.persistence.OrderBy;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/** Satu jabatan pada bagan struktur organisasi. */
@Entity
@Table(name = "org_position")
@Getter
@Setter
@NoArgsConstructor
public class OrgPosition {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	/** Periode kepengurusan, mis. "2026 - 2029". */
	@Column(nullable = false, length = 20)
	private String period;

	/** Baris pada bagan, dari atas ke bawah. */
	@Column(name = "row_no", nullable = false)
	private int rowNo;

	/** Urutan dari kiri ke kanan dalam satu baris. */
	@Column(name = "col_no", nullable = false)
	private int colNo;

	@Column(nullable = false, length = 100)
	private String title;

	/** Pengurus jabatan ini, urut tampil. */
	@OneToMany(mappedBy = "position", cascade = CascadeType.ALL, orphanRemoval = true)
	@OrderBy("sortOrder ASC")
	private List<OrgHolder> holders = new ArrayList<>();

	@Column(name = "created_at", nullable = false, updatable = false)
	private Instant createdAt;

	@Column(name = "updated_at", nullable = false)
	private Instant updatedAt;

	@PrePersist
	void onCreate() {
		createdAt = Instant.now();
		updatedAt = createdAt;
	}

	@PreUpdate
	void onUpdate() {
		updatedAt = Instant.now();
	}
}
