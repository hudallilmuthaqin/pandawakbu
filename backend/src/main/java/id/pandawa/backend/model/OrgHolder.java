package id.pandawa.backend.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/** Satu pengurus pada sebuah jabatan, dengan foto profil opsional. */
@Entity
@Table(name = "org_holder")
@Getter
@Setter
@NoArgsConstructor
public class OrgHolder {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	@ManyToOne(fetch = FetchType.LAZY, optional = false)
	@JoinColumn(name = "position_id", nullable = false)
	private OrgPosition position;

	/** Urutan tampil dalam jabatan, mulai 0. */
	@Column(name = "sort_order", nullable = false)
	private int sortOrder;

	@Column(nullable = false, length = 100)
	private String name;

	/** URL foto unggahan (/api/files/org/...), null = tampil inisial. */
	@Column(name = "photo_url", length = 255)
	private String photoUrl;
}
