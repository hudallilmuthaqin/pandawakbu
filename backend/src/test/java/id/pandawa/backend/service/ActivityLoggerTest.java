package id.pandawa.backend.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;

import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.Executor;
import java.util.concurrent.RejectedExecutionException;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import id.pandawa.backend.model.ActivityCategory;
import id.pandawa.backend.model.MemberActivity;
import id.pandawa.backend.repository.MemberActivityRepository;

/**
 * PP-16: jejak aktivitas tidak lagi disimpan di thread request (yang masih memegang koneksi transaksi utama),
 * melainkan diserahkan ke antrean setelah transaksi selesai.
 */
class ActivityLoggerTest {

	private final MemberActivityRepository repository = mock(MemberActivityRepository.class);
	private final PlatformTransactionManager txManager = mock(PlatformTransactionManager.class);
	private final List<Runnable> queued = new ArrayList<>();
	private final ActivityLogger logger = new ActivityLogger(repository, txManager, (Executor) queued::add);

	@AfterEach
	void clearSynchronization() {
		if (TransactionSynchronizationManager.isSynchronizationActive()) TransactionSynchronizationManager.clearSynchronization();
	}

	@Test
	void savedOnQueueAfterCommitNotOnRequestThread() {
		TransactionSynchronizationManager.initSynchronization();
		logger.log(1L, ActivityCategory.ABSENSI, "Absen lewat tombol", "Latihan");
		assertThat(queued).isEmpty();

		complete(TransactionSynchronization.STATUS_COMMITTED);

		// Thread request (afterCompletion, koneksi utama belum dilepas) tidak menyentuh database sama sekali
		verifyNoInteractions(repository, txManager);
		assertThat(queued).hasSize(1);
		queued.get(0).run();
		verify(txManager).getTransaction(any());
		verify(repository).save(any(MemberActivity.class));
	}

	@Test
	void normalActivityOfRolledBackTransactionIsNotQueued() {
		TransactionSynchronizationManager.initSynchronization();
		logger.log(1L, ActivityCategory.PROFIL, "Ubah profil", null);
		complete(TransactionSynchronization.STATUS_ROLLED_BACK);
		assertThat(queued).isEmpty();
	}

	@Test
	void failedAttemptIsQueuedEvenWhenRolledBack() {
		TransactionSynchronizationManager.initSynchronization();
		logger.logFailed(1L, ActivityCategory.LOGIN, "Login gagal", "Password salah");
		complete(TransactionSynchronization.STATUS_ROLLED_BACK);
		assertThat(queued).hasSize(1);
	}

	@Test
	void outsideTransactionIsAlsoQueued() {
		logger.log(1L, ActivityCategory.LOGIN, "Login", null);
		verifyNoInteractions(repository);
		assertThat(queued).hasSize(1);
	}

	@Test
	void fullQueueNeverFailsTheRequest() {
		ActivityLogger full = new ActivityLogger(repository, txManager, r -> {
			throw new RejectedExecutionException("penuh");
		});
		assertThatCode(() -> full.log(1L, ActivityCategory.ABSENSI, "Absen", null)).doesNotThrowAnyException();
		verify(repository, never()).save(any());
	}

	private static void complete(int status) {
		List<TransactionSynchronization> syncs = TransactionSynchronizationManager.getSynchronizations();
		TransactionSynchronizationManager.clearSynchronization();
		syncs.forEach(s -> s.afterCompletion(status));
	}
}
