/* FreeRunTrip: authenticated social feed, matching frt_social_* SQL. */
(() => {
  'use strict';
  const client = window.freeRunTripSupabase;
  if (!client) { console.error('Supabase must load before frt-social.js'); return; }
  const bucket = client.storage.from('frt-social-images');
    // STEP 6-7-4 대표 사진 주소 재사용
  const frtCoverCache = new Map();

  async function frtCoverUrl(viewer, path) {
    const key = JSON.stringify([viewer, path]);
    const now = Date.now();
    const hit = frtCoverCache.get(key);

    // 유효한 주소 또는 진행 중인 요청 재사용
    if (hit && hit.until > now) {
      return hit.request;
    }

    const entry = {
      // STEP 5-7-2-E-2-D-4-D
      // 사진 주소 50분 재사용
      // 서버 주소 유효시간 60분 중 10분 여유 확보
      until: now + 50 * 60 * 1000,

      request: Promise.resolve()
        .then(() => bucket.createSignedUrl(path, 3600))
        .then(result => {
          if (result.error || !result.data?.signedUrl) {
            throw result.error ||
              new Error('사진 주소 없음');
          }

          return result;
        })
        .catch(error => {
          if (frtCoverCache.get(key) === entry) {
            frtCoverCache.delete(key);
          }

          return {
            data: null,
            error
          };
        })
    };

    frtCoverCache.set(key, entry);

    // 최대 100개 주소만 보관
    if (frtCoverCache.size > 100) {
      frtCoverCache.delete(
        frtCoverCache.keys().next().value
      );
    }

    return entry.request;
  }
  // STEP 6-5-1 다중 사진 경로 관리
  const frtProfileMedia = new WeakMap();
    // STEP 6-8-2-1 고품질 프로필 썸네일 생성
  const frtThumbStates = new WeakMap();
  const frtThumbCache = new Map();
    // STEP 5-7-2-A 프로필 전용 IndexedDB 저장소
  const FRT_PROFILE_THUMB_DB =
    'FreeRunTripProfileThumbsV1';

  const FRT_PROFILE_THUMB_STORE = 'thumbnails';

    // STEP 5-7-2-D 내 프로필 캐시 계정 관리
  let frtProfileThumbOwner = null;

  function frtSwitchProfileThumbOwner(nextOwner) {
    const previous = frtProfileThumbOwner;

    frtProfileThumbOwner = nextOwner;

    // 최초 실행 또는 동일 계정이면 기존 캐시 유지
    if (
      !previous ||
      previous === nextOwner ||
      previous === 'guest'
    ) {
      return;
    }

    try {
      // 이전 계정의 프로필 전용 임시 저장소만 정리
      const request = window.indexedDB?.deleteDatabase(
        FRT_PROFILE_THUMB_DB + ':' + previous
      );

      if (!request) return;

      request.onblocked = () => {
        console.warn(
          '이전 계정의 프로필 캐시 정리 대기 중'
        );
      };

      request.onerror = () => {
        console.warn(
          '이전 계정의 프로필 캐시 정리 실패'
        );
      };

    } catch {
      console.warn(
        '프로필 캐시 저장소에 접근할 수 없어요.'
      );
    }
  }
  function frtOpenProfileThumbDB(owner) {
    return new Promise(resolve => {
      if (
        typeof owner !== 'string' ||
        !owner.trim() ||
        owner === 'guest'
      ) {
        resolve(null);
        return;
      }

      let settled = false;
      let request;

      // 저장소가 응답하지 않아도 기존 화면 동작 유지
      const timer = setTimeout(() => {
        finish(null);
      }, 1500);

      function finish(db) {
        if (settled) {
          if (db) db.close();
          return;
        }

        settled = true;
        clearTimeout(timer);
        resolve(db);
      }

      try {
        if (!window.indexedDB) {
          finish(null);
          return;
        }

        // 사용자 계정별 저장 공간 분리
        request = window.indexedDB.open(
          FRT_PROFILE_THUMB_DB + ':' + owner,
          1
        );

        request.onupgradeneeded = () => {
          const db = request.result;

          if (
            !db.objectStoreNames.contains(
              FRT_PROFILE_THUMB_STORE
            )
          ) {
            const store = db.createObjectStore(
              FRT_PROFILE_THUMB_STORE,
              {
                keyPath: 'path'
              }
            );

            // 오래된 썸네일 정리용
            store.createIndex(
              'lastUsedAt',
              'lastUsedAt',
              {
                unique: false
              }
            );
          }
        };

        request.onsuccess = () => {
          const db = request.result;

          // 향후 저장소 버전 변경 대응
          db.onversionchange = () => {
            db.close();
          };

          finish(db);
        };

        request.onerror = () => {
          finish(null);
        };

        request.onblocked = () => {
          finish(null);
        };

      } catch {
        // 저장소 사용 불가 시 기존 방식 유지
        finish(null);
      }
    });
  }

    // STEP 5-7-2-B 내 프로필 썸네일 저장·조회·삭제
  async function frtProfileThumbTask(
    owner,
    path,
    action,
    blob
  ) {
    // 계정 및 사진 경로 확인
    if (
      owner !== frtProfileThumbOwner ||
      !owner ||
      owner === 'guest' ||
      typeof path !== 'string' ||
      !path.startsWith(owner + '/') ||
      !['get', 'put', 'delete'].includes(action)
    ) {
      return null;
    }

    // 정상적인 WebP 썸네일만 저장
    if (
      action === 'put' && (
        !(blob instanceof Blob) ||
        blob.type !== 'image/webp' ||
        !blob.size
      )
    ) {
      return null;
    }

    // 현재 계정 상태 보관
    const epoch = reactionAccountEpoch;

    const db = await frtOpenProfileThumbDB(owner);

    if (!db) return null;

    try {
      // 저장소를 여는 동안 계정이 변경된 경우 중단
      if (epoch !== reactionAccountEpoch) {
        return null;
      }

      return await new Promise(resolve => {
        const tx = db.transaction(
          FRT_PROFILE_THUMB_STORE,
          'readwrite'
        );

        const store = tx.objectStore(
          FRT_PROFILE_THUMB_STORE
        );

        let result = null;

        // 저장소 작업 실패 시 기존 화면 동작 유지
        tx.onabort = () => resolve(null);

        // 작업이 완전히 종료된 후 결과 반환
        tx.oncomplete = () => {
          resolve(
            epoch === reactionAccountEpoch
              ? result
              : null
          );
        };

        // STEP 5-7-2-C 저장 및 삭제 시 용량 관리
        if (action === 'put' || action === 'delete') {
          const limit = 100 * 1024 * 1024;
          const meta = '__totalBytes';
          const writing = action === 'put';
          const size = writing ? blob.size : 0;

          // 단일 사진이 전체 제한을 넘으면 저장 생략
          if (size > limit) return;

          // 사진과 전체 사용 용량을 함께 저장
          function save(total) {
            if (epoch !== reactionAccountEpoch) {
              tx.abort();
              return;
            }

            if (writing) {
              store.put({
                path,
                blob,
                size,
                lastUsedAt: Date.now()
              });
            }

            store.put({
              path: meta,
              total
            });

            result = true;
          }

          // 기존 사진 교체 및 삭제 용량 반영
          function apply(total) {
            const old = store.get(path);

            old.onsuccess = () => {
              // 교체할 사진의 기존 용량 제외
              total += size - (old.result?.size || 0);

              store.delete(path);

              // 100MB 이내라면 바로 저장
              if (total <= limit) {
                save(total);
                return;
              }

              // 가장 오래 사용하지 않은 썸네일부터 정리
              const cursor = store
                .index('lastUsedAt')
                .openCursor();

              cursor.onsuccess = () => {
                const item = cursor.result;

                // 용량 계산에 문제가 있으면 작업 취소
                if (!item) {
                  tx.abort();
                  return;
                }

                // 임시 썸네일 용량 차감
                total -= item.value.size;

                // 프로필 전용 임시 썸네일만 삭제
                item.delete();

                if (total <= limit) {
                  save(total);
                } else {
                  item.continue();
                }
              };
            };
          }

          // 저장된 전체 용량 조회
          const usage = store.get(meta);

          usage.onsuccess = () => {
            if (
              Number.isSafeInteger(
                usage.result?.total
              )
            ) {
              apply(usage.result.total);
              return;
            }

            // 합계가 없을 때만 기존 썸네일 용량 집계
            let total = 0;

            const scan = store
              .index('lastUsedAt')
              .openCursor();

            scan.onsuccess = () => {
              const item = scan.result;

              if (!item) {
                apply(total);
                return;
              }

              total += item.value.size;
              item.continue();
            };
          };

          return;
        }

        // 기존 썸네일 조회
        const request = store.get(path);

        request.onsuccess = () => {
          const row = request.result;

          if (
            !row ||
            epoch !== reactionAccountEpoch
          ) {
            return;
          }

          // 저장된 이미지 데이터 확인
          if (
            !(row.blob instanceof Blob) ||
            row.blob.type !== 'image/webp' ||
            !row.blob.size
          ) {
            return;
          }

          result = row.blob;

          const now = Date.now();

          // 불필요한 반복 쓰기 방지
          // 마지막 사용 시간은 1분 간격으로 갱신
          if (now - row.lastUsedAt >= 60000) {
            store.put({
              ...row,
              lastUsedAt: now
            });
          }
        };
      });

    } catch {
      // 저장소 오류 발생 시 기존 방식 유지
      return null;

    } finally {
      // 저장소 연결 해제
      db.close();
    }
  }
  // 썸네일 임시 캐시
    // STEP 5-7-3-C-3-1
  // 프로필 진입 전 기기 저장 썸네일 사전 준비
  function frtWarmOwnThumbs(owner) {
    if (!owner || owner === 'guest') return;

    const epoch = reactionAccountEpoch;

    const active = () =>
      owner === frtProfileThumbOwner &&
      epoch === reactionAccountEpoch;

    // 홈피드 초기 로딩과의 경합 완화
    setTimeout(async () => {
      if (!active()) return;

      const db = await frtOpenProfileThumbDB(owner);

      if (!db) return;

      try {
        if (!active()) return;

        // 사전 준비는 읽기 전용으로 실행
        const tx = db.transaction(
          FRT_PROFILE_THUMB_STORE,
          'readonly'
        );

        const request = tx
          .objectStore(FRT_PROFILE_THUMB_STORE)
          .index('lastUsedAt')
          .openCursor(null, 'prev');

        let count = 0;

        request.onsuccess = () => {
          const cursor = request.result;

          if (!cursor || !active()) return;

          const { path, blob } = cursor.value;

          // 최근 사용한 사진 최대 6장만 확인
          if (++count < ownFirstBatch) {
            cursor.continue();
          }

          // 현재 계정의 정상적인 WebP 사진만 사용
          if (
            typeof path !== 'string' ||
            !path.startsWith(owner + '/') ||
            !(blob instanceof Blob) ||
            !blob.size ||
            blob.type !== 'image/webp'
          ) {
            return;
          }

          const key = JSON.stringify([
            owner,
            path
          ]);

          // 이미 준비된 사진은 중복 처리하지 않음
          if (frtThumbCache.has(key)) return;

          const reader = new FileReader();

          reader.onload = () => {
            if (
              !active() ||
              !reader.result ||
              frtThumbCache.has(key)
            ) {
              return;
            }

            // 기존 메모리 썸네일 캐시 재사용
            frtRememberThumb(
              key,
              reader.result
            );

          };

          reader.readAsDataURL(blob);
        };

      } catch (error) {
        console.warn(
          '썸네일 사전 준비 생략',
          error
        );

      } finally {
        db.close();
      }
    }, 1200);
  }
  function frtRememberThumb(key, src) {
    frtThumbCache.set(key, {
      src,
      until: Date.now() + 10 * 60 * 1000
    });

    // 최대 60개 보관
    if (frtThumbCache.size > 60) {
      frtThumbCache.delete(
        frtThumbCache.keys().next().value
      );
    }
  }

  // 가로 최대 800px, WebP 품질 95%
  function frtEncodeThumb(image) {
    if (!image.naturalWidth || !image.naturalHeight) {
      return null;
    }

    const canvas = document.createElement('canvas');

    // 원본이 800px보다 작으면 확대하지 않음
    canvas.width = Math.min(
      800,
      image.naturalWidth
    );

    // 원본 사진 비율 유지
    canvas.height = Math.max(
      1,
      Math.round(
        image.naturalHeight *
        canvas.width /
        image.naturalWidth
      )
    );

    if (!canvas.width || canvas.height > 4096) {
      return null;
    }

    const ctx = canvas.getContext('2d');

    if (!ctx) return null;

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';

    ctx.drawImage(
      image,
      0,
      0,
      canvas.width,
      canvas.height
    );

    const url = canvas.toDataURL(
      'image/webp',
      0.95
    );

    // 캔버스 메모리 해제
    canvas.width = 0;
    canvas.height = 0;

    // WebP 변환 지원 여부 확인
    return url.startsWith('data:image/webp;base64,')
      ? url
      : null;
  }

    // STEP 6-8-2-2 프로필 썸네일 및 원본 전환
  async function frtShowProfilePhoto(image, expanded) {
    const state = frtThumbStates.get(image);

    if (!state || state.epoch !== reactionAccountEpoch) {
      return;
    }

    state.expanded = expanded;

    const thumb = !expanded && state.thumb;

    // STEP 5-7-2-E-2-A 필요한 순간 원본 주소 요청
    if (
      !thumb &&
      !state.original &&
      state.deferredCover
    ) {
      // 동일한 원본 주소 중복 요청 방지
      if (state.loadingOriginal) return;

      const { owner, path } = state.deferredCover;

      // 현재 로그인 계정 확인
      if (owner !== frtProfileThumbOwner) return;

      state.loadingOriginal = true;

      void frtCoverUrl(owner, path).then(result => {
        state.loadingOriginal = false;

        // 요청 도중 계정 및 사진 상태 변경 확인
        if (
          state.epoch !== reactionAccountEpoch ||
          owner !== frtProfileThumbOwner ||
          frtThumbStates.get(image) !== state
        ) {
          return;
        }

        const url = result?.data?.signedUrl;

        // 주소 발급 실패 시 기존 썸네일 유지
        if (!url) {
          if (!state.thumb) {
            image.dispatchEvent(
              new Event('error')
            );
          }

          return;
        }

        // 원본 사진 주소 보관
        state.original = url;

        // 현재 화면 상태에 맞춰 사진 표시
        frtShowProfilePhoto(
          image,
          state.expanded
        );
      });

      return;
    }

    const src = thumb || state.original;
        // STEP 5-7-2-E-2-D-1-C
    // 원본 준비 완료까지 기존 사진 유지
    if (
      expanded &&
      state.thumb &&
      state.deferredCover &&
      src &&
      image.getAttribute('src') !== src
    ) {
      const { owner, path } = state.deferredCover;

      // 중복 준비 및 계정 변경 방지
      if (
        owner !== frtProfileThumbOwner ||
        state.preparing
      ) {
        return;
      }

      const current = () =>
        state.epoch === reactionAccountEpoch &&
        owner === frtProfileThumbOwner &&
        frtThumbStates.get(image) === state &&
        state.original === src;

      state.preparing = true;

      try {
        // 화면에 표시하지 않고 원본 준비
        const probe = new Image();

        if (image.crossOrigin !== null) {
          probe.crossOrigin = image.crossOrigin;
        }

        probe.src = src;

        // 이미지 디코딩 완료까지 대기
        await probe.decode();

      } catch {
        // 준비 실패 시 기존 경량 사진 유지
        if (current()) {
          state.original = null;

          frtCoverCache.delete(
            JSON.stringify([owner, path])
          );
        }

        return;

      } finally {
        state.preparing = false;
      }

      // 준비 중 화면을 벗어났다면 교체하지 않음
      if (
        !current() ||
        !state.expanded ||
        !image.isConnected
      ) {
        return;
      }
    }

    // STEP 5-6-3 이미지 사용 형식 구분
    image.dataset.frtResolution = thumb
      ? (
          thumb.startsWith('data:')
            ? 'webp-800-q95'
            : 'feed-webp'
        )
      : 'original';

    if (image.getAttribute('src') !== src) {
      image.src = src;
    }
  }

  // STEP 5-6-3 프로필 경량 WebP 이미지 우선 연결
  function frtBindGridPhoto(
    image,
    original,
    viewer,
    path,
    preview = null
  ) {
    const key = JSON.stringify([viewer, path]);
    const cached = frtThumbCache.get(key);

    const state = {
      epoch: reactionAccountEpoch,
      original,
      expanded: false,
      thumb: cached?.until > Date.now()
        ? cached.src
        : preview
    };

    frtThumbStates.set(image, state);

    // 기존 썸네일이 없으면 새로 생성
    if (!state.thumb) {
      image.crossOrigin = 'anonymous';

      image.addEventListener('load', () => {
        if (
          state.epoch !== reactionAccountEpoch ||
          !image.hasAttribute('crossorigin')
        ) {
          return;
        }

        try {
          state.thumb = frtEncodeThumb(image);

          if (!state.thumb) return;

          frtRememberThumb(key, state.thumb);

          frtShowProfilePhoto(
            image,
            state.expanded
          );

        } catch {
          // 변환 실패 시 원본 유지
        }
      }, { once: true });
    }

    // 썸네일 또는 사진 로딩 실패 대응
    image.addEventListener('error', event => {
      if (state.epoch !== reactionAccountEpoch) {
        return;
      }

      if (image.getAttribute('src') !== original) {
        event.stopImmediatePropagation();

        frtThumbCache.delete(key);
        state.thumb = null;

        frtShowProfilePhoto(
          image,
          state.expanded
        );

      } else if (image.hasAttribute('crossorigin')) {
        event.stopImmediatePropagation();

        image.removeAttribute('crossorigin');
        image.src = original;

      } else {
        frtCoverCache.delete(key);
      }
    }, true);

    frtShowProfilePhoto(image, false);
  }

      // STEP 5-7-2-E-2-B 내 프로필 사진은 캐시부터 확인
  async function frtBindOwnThumb(
    image,
    owner,
    post,
    order,
    valid
  ) {
    const path = post.image_path;
    const epoch = reactionAccountEpoch;

    const current = () =>
      owner === frtProfileThumbOwner &&
      epoch === reactionAccountEpoch;

    const key = JSON.stringify([owner, path]);

    const useCache =
      order < ownFirstBatch && current();

    if (useCache) {
      // 1순위 메모리 캐시 확인
      const memory = frtThumbCache.get(key);

      let thumb =
        memory?.until > Date.now()
          ? memory.src
          : null;

      if (!thumb) {
        // 2순위 IndexedDB 저장 사진 확인
        const read = async () => {
          const blob = await frtProfileThumbTask(
            owner,
            path,
            'get'
          );

          if (!blob || !current()) return null;

          return new Promise(resolve => {
            const reader = new FileReader();

            reader.onload = () =>
              resolve(reader.result);

            reader.onerror =
              reader.onabort = () => resolve(null);

            reader.readAsDataURL(blob);
          });
        };

        // 기기 저장 사진을 최대 250ms까지 기다림
        const thumbTimeout = 250;
        let timer;

        const reading = read().catch(() => null);

        thumb = await Promise.race([
          reading,
          new Promise(resolve => {
            timer = setTimeout(() => resolve(null), thumbTimeout);
          })
        ]);

        clearTimeout(timer);

        if (!current() || !valid()) return;

        if (thumb) {
          frtRememberThumb(key, thumb);

          image.dataset.frtCache = 'indexeddb';
        }

      } else {
        image.dataset.frtCache = 'memory';

      }

      // 기기에 저장된 사진이 있으면 즉시 사용
      if (thumb) {
        const state = {
          epoch,
          thumb,
          expanded: false,
          original: null,

          // 상세 화면 진입 시 원본 주소 요청
          deferredCover: {
            owner,
            path
          }
        };

        frtThumbStates.set(image, state);

        // 저장된 사진 또는 원본 로딩 실패 대응
        image.addEventListener('error', event => {
          if (
            !current() ||
            frtThumbStates.get(image) !== state
          ) {
            return;
          }

          if (
            state.thumb &&
            image.getAttribute('src') === state.thumb
          ) {
            event.stopImmediatePropagation();

            // 손상된 임시 썸네일 정리
            frtThumbCache.delete(key);

            delete image.dataset.frtCache;

            state.thumb = null;

            void frtProfileThumbTask(
              owner,
              path,
              'delete'
            );

            // 원본 사진으로 복구 시도
            frtShowProfilePhoto(
              image,
              state.expanded
            );

          } else if (state.original) {
            frtCoverCache.delete(key);

            state.original = null;

            if (state.thumb) {
              image.src = state.thumb;
            }
          }
        }, true);

        // 서버 사진 주소 요청 없이 격자 표시
        frtShowProfilePhoto(image, false);

        return;
      }
    }

    const [first] = frtFeedCandidates(
      post,
      path
    );

    const [full, small] = await Promise.all([
      frtCoverUrl(owner, path),

      first !== path
        ? frtCoverUrl(owner, first)
        : null
    ]);

    if (
      !valid() ||
      epoch !== reactionAccountEpoch
    ) {
      return;
    }

    const original = checked(full)?.signedUrl;

    if (!original) {
      throw new Error('이미지 주소 없음');
    }

    const preview =
      small?.data?.signedUrl || null;

    if (useCache) {
      // 저장된 썸네일이 없으면 기존 사진 활용
      image.crossOrigin = 'anonymous';

      image.addEventListener('load', () => {
        const save = async () => {
          if (
            !current() ||
            !image.complete ||
            !image.naturalWidth
          ) {
            return;
          }

          const state = frtThumbStates.get(image);

          if (!state || state.expanded) return;

          // 기존 썸네일 재사용 또는 신규 생성
          const src =
            state.thumb?.startsWith(
              'data:image/webp;base64,'
            )
              ? state.thumb
              : frtEncodeThumb(image);

          if (!src || !current()) return;

          // 로컬 이미지 데이터를 Blob으로 변환
          const blob = await (
            await fetch(src)
          ).blob();

          if (!current()) return;

          // 메모리 및 IndexedDB에 저장
          frtRememberThumb(key, src);

          await frtProfileThumbTask(
            owner,
            path,
            'put',
            blob
          );
        };

        // 화면 표시를 방해하지 않도록 유휴 시간 활용
        const run = () => {
          void save().catch(() => {});
        };

        if (window.requestIdleCallback) {
          window.requestIdleCallback(run, {
            timeout: 2000
          });
        } else {
          setTimeout(run, 100);
        }
      }, {
        once: true
      });
    }

    // 기존 프로필 사진 표시 및 원본 전환 유지
    frtBindGridPhoto(
      image,
      original,
      owner,
      path,
      preview
    );
  }
  // STEP 5-7-2-E-2-D-1 내 프로필 원본 사진 요청 제한
  const frtDetailWatch = new WeakMap();
  const frtCurrentCover = new WeakMap();

  function frtSetGridMode(grid, expanded, card) {
    // 이전 화면의 사진 관찰 종료
    frtDetailWatch.get(grid)?.disconnect();

    frtDetailWatch.delete(grid);
    frtCurrentCover.delete(grid);

    const images = grid.querySelectorAll(
      'img.recent-run-photo'
    );

    // 격자 복귀 및 타인 프로필은 기존 동작 유지
    if (
      !expanded ||
      grid.id !== 'profileRecentRuns' ||
      !card
    ) {
      images.forEach(img =>
        frtShowProfilePhoto(img, expanded)
      );

      return;
    }

    // 선택한 게시물의 대표 사진만 우선 원본 요청
    const selected = card.querySelector(
      'img.recent-run-photo'
    );

    if (selected) {
      frtCurrentCover.set(grid, selected);
      frtShowProfilePhoto(selected, true);
    }

    // STEP 5-7-2-E-2-D-2 세로 이동 후 대표 사진 한 장만 전환
    const control = new AbortController();
    const options = {
      capture: true, passive: true, signal: control.signal
    };
    let timer;
    let until = 0;
    const positions = new Map();

    frtDetailWatch.set(grid, {
      disconnect() {
        control.abort();
        clearTimeout(timer);
      }
    });

    function arm() {
      until = performance.now() + 800;
      for (let p = grid; p; p = p.parentElement) {
        positions.set(p, p.scrollTop);
      }
    }

    window.addEventListener('pointerdown', e => {
      if (e.pointerType !== 'mouse') return;
      const p = e.target;
      if (e.clientX >= document.documentElement.clientWidth ||
          (p instanceof HTMLElement && p.contains(grid) &&
           e.clientX >= p.getBoundingClientRect().left + p.clientLeft + p.clientWidth)) arm();
    }, options);

    window.addEventListener('wheel', e => {
      if (!e.ctrlKey && Math.abs(e.deltaY) > Math.abs(e.deltaX)) arm();
    }, options);

    let start;
    window.addEventListener('touchstart', e => {
      start = e.touches[0];
    }, options);
    window.addEventListener('touchmove', e => {
      if (!start || e.touches.length !== 1) return;
      const t = e.touches[0];
      if (Math.abs(t.clientY - start.clientY) >
          Math.abs(t.clientX - start.clientX)) arm();
    }, options);

    window.addEventListener('keydown', e => {
      if (['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown',
           'Home', 'End', ' '].includes(e.key)) arm();
    }, options);

    window.addEventListener('scroll', e => {
      const p = e.target === document ? document.scrollingElement : e.target;
      if (performance.now() > until || !positions.has(p) ||
          positions.get(p) === p.scrollTop) return;
      positions.set(p, p.scrollTop);
      until = performance.now() + 350;
      clearTimeout(timer);
            timer = setTimeout(() => showCurrent(p), 120);
    }, options);

    // STEP 5-7-2-E-2-D-2-K
    // 실제 스크롤 영역 기준으로 사진 노출 범위 계산
    function showCurrent(scroller) {
      if (
        !grid.isConnected ||
        document.hidden ||
        !grid.classList.contains('frt-profile-expanded')
      ) return;

      const bar = grid.previousElementSibling;

      let top = Math.max(
        0,
        bar?.getBoundingClientRect().bottom || 0
      );

      let bottom = window.innerHeight;

      // 별도의 내부 스크롤 영역이 있는 경우만 보정
      if (
        scroller !== document.scrollingElement &&
        scroller !== document.documentElement
      ) {
        const rect = scroller.getBoundingClientRect();
        const startY = rect.top + scroller.clientTop;

        top = Math.max(top, startY);

        bottom = Math.min(
          bottom,
          startY + scroller.clientHeight
        );
      }

      // 유효한 화면 영역 확인
      if (bottom <= top) return;

      let best;
      let nearest = Infinity;
      for (const img of images) {
        if (!grid.contains(img)) continue;
        const r = img.getBoundingClientRect();
        if (r.right <= 0 || r.left >= innerWidth) continue;
        const visible = Math.min(r.bottom, bottom) - Math.max(r.top, top);
        const distance = Math.abs(r.top + r.bottom - top - bottom);
        if (visible > 0 && distance < nearest &&
            visible >= Math.min(r.height, bottom - top) / 2) {
          best = img;
          nearest = distance;
        }
      }
      if (!best) return;

      frtCurrentCover.set(grid, best);

      const state = frtThumbStates.get(best);
      if (state && !state.expanded) frtShowProfilePhoto(best, true);
    }
  }

    // STEP A-22-6-4 홈피드용 경량 사진 우선 선택
  function frtFeedCandidates(post, path) {
    return Array.isArray(post.feed_source_paths) &&
      post.feed_source_paths.includes(path)
      ? [path + '.feed.webp', path]
      : [path];
  }

  function frtPostPaths(post) {
    const extra = Array.isArray(post.extra_image_paths)
      ? post.extra_image_paths
      : [];

    return [post.image_path, ...extra.slice(0, 6)]
      .filter(path => typeof path === 'string' && path.trim());
  }
    // STEP 6-5-2 여러 장의 게시물 사진 넘기기
  // 대표 사진을 DOM에 넣은 후 호출. 격자로 돌아갈 때 반환된 함수를 호출한다.
  const frtGalleryCleanup = new WeakMap();

  function frtMountGallery(first, post) {
    frtGalleryCleanup.get(first)?.();
    const paths = frtPostPaths(post);
    if (!first.parentElement || paths.length < 2) return () => {};

    let active = true;
    let index = 0;
    let drag = null;
    const frame = document.createElement('div');
    frame.className = 'frt-gallery';
    frame.setAttribute('role', 'group');
    frame.setAttribute('aria-label', '게시물 사진');
    frame.style.cssText = 'position:relative;width:100%;min-width:0;overflow:hidden;';
    const track = document.createElement('div');
    track.tabIndex = 0;
    track.setAttribute('role', 'group');
    track.setAttribute('aria-label', '사진 목록. 좌우 방향키로 이동');
    track.style.cssText = 'display:flex;width:100%;gap:0;overflow-x:auto;overflow-y:hidden;scroll-snap-type:x mandatory;scrollbar-width:none;overscroll-behavior-x:contain;direction:ltr;';
    const badge = document.createElement('span');
    badge.setAttribute('aria-live', 'polite');
    badge.setAttribute('aria-atomic', 'true');
    badge.style.cssText = 'position:absolute;top:12px;right:12px;z-index:2;pointer-events:none;color:white;background:rgba(12,22,36,.76);border-radius:20px;font:600 13px/20px system-ui;padding:3px 10px;';
    // STEP 1-4 본인 프로필 게시물 관리 버튼 공간 확보
    if (first.closest('#profileRecentRuns.frt-profile-expanded')) {
      badge.style.right = '60px';
    }

    first.before(frame);
    frame.append(track, badge);

    const slides = paths.map((path, i) => {
      const slide = document.createElement('div');
      slide.style.cssText = 'position:relative;flex:0 0 100%;min-width:0;scroll-snap-align:start;scroll-snap-stop:always;overflow:hidden;';
      slide.setAttribute('role', 'group');
      slide.setAttribute('aria-label', (i + 1) + ' / ' + paths.length);
      if (!i) slide.append(first);
      track.append(slide);
      return slide;
    });

    // 추가 사진은 화면 가까이 왔을 때만 요청한다.
    async function load(i) {
      const slide = slides[i];
      if (!active || !i || !slide || slide.dataset.loading) return;
      slide.dataset.loading = '1';
      const msg = document.createElement('div');
      msg.style.cssText = 'position:absolute;inset:0;display:grid;place-items:center;background:#eef2f5;color:#25364a;font-size:14px;';
      slide.replaceChildren(msg);
      try {
                // STEP A-22-6-4 추가 사진 WebP 우선 다운로드
        const img = document.createElement('img');

        img.alt = '게시물 사진 ' + (i + 1);
        img.draggable = false;

        img.style.cssText =
          'position:absolute;inset:0;display:block;' +
          'width:100%;height:100%;object-fit:contain;' +
          'background:#10151c;';

        const candidates = frtFeedCandidates(
          post,
          paths[i]
        );

        for (const path of candidates) {
          if (!active) return;

          const { data } = await frtCoverUrl(
            post.viewerId,
            path
          );

          if (!active) return;

          if (!data?.signedUrl) continue;

          const ok = await new Promise(resolve => {
            img.onload = () => resolve(true);
            img.onerror = () => resolve(false);

            img.src = data.signedUrl;
          });

          img.onload = null;
          img.onerror = null;

          if (!active) return;

          if (ok) {
            slide.replaceChildren(img);
            return;
          }

          // 실패한 사진 주소 캐시 제거
          frtCoverCache.delete(
            JSON.stringify([post.viewerId, path])
          );
        }

        // 모든 경로 실패 시 기존 재시도 버튼 표시
        throw new Error('사진 로딩 실패');
      } catch {
        if (!active) return;
        const retry = document.createElement('button');
        retry.type = 'button';
        retry.textContent = '사진 다시 불러오기';
        retry.onclick = () => {
          delete slide.dataset.loading;
          void load(i);
        };
        msg.replaceChildren(retry);
      }
    }

    function move(step) {
      const next = Math.max(0, Math.min(paths.length - 1, index + step));
      track.scrollTo({
        left: next * track.clientWidth,
        behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'
      });
      void load(next);
    }

    function arrow(step, label, side) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.setAttribute('aria-label', label);
      btn.textContent = step < 0 ? '‹' : '›';
      btn.style.cssText = 'position:absolute;top:50%;transform:translateY(-50%);z-index:2;width:40px;height:40px;min-width:0;padding:0;border:0;border-radius:50%;color:white;background:rgba(12,22,36,.64);font:26px/40px system-ui;cursor:pointer;';
      btn.style[side] = '8px';
      btn.onclick = () => move(step);
      frame.append(btn);
      return btn;
    }

    const prev = arrow(-1, '이전 사진', 'left');
    const next = arrow(1, '다음 사진', 'right');
    function update() {
      if (!active) return;
      if (track.clientWidth) {
        index = Math.max(0, Math.min(paths.length - 1,
          Math.round(track.scrollLeft / track.clientWidth)));
      }
      const count = (index + 1) + '/' + paths.length;
      if (badge.textContent !== count) badge.textContent = count;
      prev.style.visibility = index === 0 ? 'hidden' : 'visible';
      next.style.visibility = index === paths.length - 1 ? 'hidden' : 'visible';
      void load(index);
    }

    track.addEventListener('scroll', update, { passive: true });
    track.addEventListener('keydown', event => {
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
      event.preventDefault();
      event.stopPropagation();
      move(event.key === 'ArrowRight' ? 1 : -1);
    });
    // 터치는 브라우저 기본 스크롤을 사용하고 마우스만 별도로 처리한다.
    track.addEventListener('dragstart', event => event.preventDefault());
    track.addEventListener('pointerdown', event => {
      if (event.pointerType !== 'mouse' || event.button !== 0 ||
          event.target.closest('button')) return;
      drag = { id: event.pointerId, x: event.clientX, y: event.clientY };
      track.setPointerCapture(event.pointerId);
    });
    track.addEventListener('pointerup', event => {
      if (!drag || drag.id !== event.pointerId) return;
      const dx = event.clientX - drag.x;
      const dy = event.clientY - drag.y;
      drag = null;
      if (Math.abs(dx) >= 36 && Math.abs(dx) > Math.abs(dy)) {
        move(dx < 0 ? 1 : -1);
      }
    });
    track.addEventListener('lostpointercapture', () => {
      drag = null;
    });

    update();

    // STEP 6-8-2-10-7-A-13
    // 현재 사진을 보는 동안 다음 사진 한 장 미리 준비
    const epoch = reactionAccountEpoch;

    let aheadTimer;
    let visible = false;

    function prepareNext() {
      clearTimeout(aheadTimer);

      const current = index;

      aheadTimer = setTimeout(() => {
        if (
          !active ||
          !visible ||
          !frame.isConnected ||
          epoch !== reactionAccountEpoch ||
          document.hidden ||
          navigator.connection?.saveData ||
          current !== index ||
          current + 1 >= paths.length
        ) {
          return;
        }

        const ownGrid = first.closest('#profileRecentRuns');

        if (
          ownGrid &&
          frtCurrentCover.get(ownGrid) !== first
        ) return;
        // 첫 번째 사진이 준비된 후 다음 사진 요청
        if (
          current === 0 &&
          !first.naturalWidth
        ) {
          return;
        }

        // 다음 사진 한 장만 미리 요청
        void load(current + 1);

      }, 200);
    }

    // 게시물 사진이 화면에 25% 이상 보일 때만 준비
    const watch = new IntersectionObserver(
      entries => {
        // 가장 최근 화면 노출 상태 확인
        const entry = entries[entries.length - 1];

        if (!frame.isConnected) {
          watch.disconnect();
          return;
        }

        visible = entry.intersectionRatio >= 0.25;

        prepareNext();
      },
      {
        threshold: 0.25
      }
    );

    watch.observe(frame);

    // 대표 사진 로딩 완료 후 다음 사진 준비
    first.addEventListener(
      'load',
      prepareNext,
      { once: true }
    );

    // 사진을 넘길 때마다 다음 사진 준비
    track.addEventListener(
      'scroll',
      prepareNext,
      { passive: true }
    );

    function cleanup() {
      // 관찰 및 대기 작업 정리
      watch.disconnect();

      clearTimeout(aheadTimer);

      first.removeEventListener(
        'load',
        prepareNext
      );

      track.removeEventListener(
        'scroll',
        prepareNext
      );

      if (!active) return;

      active = false;

      frtGalleryCleanup.delete(first);

      if (frame.parentElement) {
        frame.replaceWith(first);
      }
    }
    frtGalleryCleanup.set(first, cleanup);
    return cleanup;
  }


  let generation = 0;
  // STEP A-22-6-8-30-28 홈피드 재진입 캐시
  let recentFeed = null;
  let scope = 'recommended';
  const shownCounts = new Map();
  let root;
  let busy = false;
    let stopFeedSeen = () => {};

  function readFeedSeen(owner) {
    if (shownCounts.has(owner)) return shownCounts.get(owner);

    let ids = [];

    try {
      const saved = JSON.parse(
        localStorage.getItem('frt-feed-seen-v1:' + owner) || '[]'
      );

      if (Array.isArray(saved)) {
        ids = saved.filter(id => typeof id === 'string').slice(-2000);
      }
    } catch (error) {
      console.warn('홈피드 열람 기록 읽기 실패:', error);
    }

    const seen = new Set(ids);
    shownCounts.set(owner, seen);
    return seen;
  }

  function saveFeedSeen(owner, seen, postId) {
    const id = String(postId);
    if (seen.has(id)) return;

    seen.add(id);

    // 최근 열람한 게시물 최대 2,000개 보관
    while (seen.size > 2000) {
      seen.delete(seen.values().next().value);
    }

    try {
      localStorage.setItem(
        'frt-feed-seen-v1:' + owner,
        JSON.stringify([...seen])
      );
    } catch (error) {
      // 저장 공간이 부족해도 현재 화면에서는 계속 활용
      console.warn('홈피드 열람 기록 저장 실패:', error);
    }
  }

  function selectRecommendedPosts(posts, seen) {
    // 입력은 서버에서 최신순으로 정렬되어 있다.
    const unique = [
      ...new Map(posts.map(post => [String(post.id), post])).values()
    ];

    const total = Math.min(20, unique.length);
    const recent = unique.slice(0, Math.round(total * 0.7));
    const used = new Set(recent.map(post => String(post.id)));

    const unseen = unique.filter(post =>
      !used.has(String(post.id)) &&
      !seen.has(String(post.id))
    );

    // 아직 안 본 후보를 무작위로 섞는다.
    for (let i = unseen.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [unseen[i], unseen[j]] = [unseen[j], unseen[i]];
    }

    const discovery = unseen.slice(0, total - recent.length);
    discovery.forEach(post => used.add(String(post.id)));

    // 안 본 게시물이 부족하면 남은 최신 게시물로 채운다.
    for (const post of unique) {
      if (recent.length + discovery.length >= total) break;

      if (!used.has(String(post.id))) {
        recent.push(post);
        used.add(String(post.id));
      }
    }

    // 안 본 게시물을 최신 게시물 사이에 고르게 배치
    const result = [];
    const discoveryCount = discovery.length;

    for (let i = 0; i < total; i++) {
      const useDiscovery =
        Math.floor((i + 1) * discoveryCount / total) >
        Math.floor(i * discoveryCount / total);

      result.push(
        useDiscovery ? discovery.shift() : recent.shift()
      );
    }

    return result;
  }

  function observeFeedSeen(posts, cards, owner, token) {
    stopFeedSeen();

    if (!('IntersectionObserver' in window)) return;

    const seen = readFeedSeen(owner);
    const timers = new Map();
    const targets = new Map();
    const visible = new Set();

    const active = () =>
      token === generation &&
      !document.hidden &&
      !document.getElementById('homeScreen')
        ?.classList.contains('hidden') &&
      !document.body.classList.contains('frt-search-page-open');

    function cancel(target) {
      clearTimeout(timers.get(target));
      timers.delete(target);
    }

    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        const target = entry.target;

        cancel(target);
        visible.delete(target);

        if (!entry.isIntersecting || entry.intersectionRatio < 0.25) {
          continue;
        }

        visible.add(target);
        if (!active()) continue;

        timers.set(target, setTimeout(() => {
          timers.delete(target);

          if (!active() || !visible.has(target) || !target.isConnected) {
            return;
          }

          // 고정 헤더나 다른 화면에 가려진 경우 제외
          const rect = target.getBoundingClientRect();
          const left = Math.max(0, rect.left);
          const right = Math.min(window.innerWidth, rect.right);
          const top = Math.max(0, rect.top);
          const bottom = Math.min(window.innerHeight, rect.bottom);

          if (right <= left || bottom <= top) return;

          const hit = document.elementFromPoint(
            (left + right) / 2,
            (top + bottom) / 2
          );

          if (hit !== target && !target.contains(hit)) return;

          saveFeedSeen(owner, seen, targets.get(target));
          observer.unobserve(target);
          visible.delete(target);
        }, 1000));
      }
    }, { threshold: [0, 0.25] });

    // STEP 6-8-2-10-4 실제 사진 로딩 후 열람 관찰 시작
    cards.forEach((card, index) => {
      const img = card.querySelector(
        'img.frt-post-media'
      );

      const id = posts[index].id;

      if (!img || seen.has(String(id))) return;

      function start() {
        if (
          token !== generation ||
          !img.isConnected
        ) {
          return;
        }

        const target =
          img.closest('.frt-gallery') || img;

        targets.set(target, id);

        observer.observe(target);
      }

      // 이미 로딩된 사진은 즉시 관찰
      if (img.complete && img.naturalWidth > 0) {
        start();

      } else {
        // 사진 로딩 완료 후 관찰
        img.addEventListener(
          'load',
          start,
          { once: true }
        );
      }
    });

    function onVisibilityChange() {
      for (const target of timers.keys()) cancel(target);

      // 탭으로 돌아오면 1초를 새로 측정
      for (const target of targets.keys()) {
        observer.unobserve(target);
        observer.observe(target);
      }
    }

    document.addEventListener('visibilitychange', onVisibilityChange);

    stopFeedSeen = () => {
      observer.disconnect();
      for (const target of timers.keys()) cancel(target);
      visible.clear();
      document.removeEventListener(
        'visibilitychange',
        onVisibilityChange
      );
    };
  }

  const el = (tag, text, cls) => {
    const node = document.createElement(tag);
    if (text !== undefined) node.textContent = text;
    if (cls) node.className = cls;
    return node;
  };
  const checked = result => { if (result.error) throw result.error; return result.data; };
  async function user() {
    const data = checked(await client.auth.getUser());
    if (!data?.user) throw new Error('로그인이 필요해요.');
    return data.user;
  }
  async function names(ids) {
    if (!ids.length) return new Map();
    const rows = checked(await client.rpc('frt_social_author_names', {
      author_ids: [...new Set(ids)]
    }));
    return new Map((rows || []).map(row => [row.user_id, row.username]));
  }
  const author = (map, id) => map.get(id) || '사용자';

  function accountIdentity(map, id, compact = false, homeViewer = null) {
    const identity = el(
      'span',
      undefined,
      'frt-account-identity'
    );

    const avatar = el(
      'span',
      undefined,
      'frt-account-identity-avatar'
    );

    avatar.setAttribute('aria-hidden', 'true');
    paintAvatar(avatar, null);

    identity.append(
      avatar,
      el('strong', author(map, id), 'frt-account-identity-name')
    );

    // STEP 5-7-3-G-1
    // 홈피드 작성자 사진은 준비가 끝난 뒤 표시
    if (compact) avatar.style.visibility = 'hidden';

    // STEP 5-7-3-G-3-4 홈피드 첫 작성자 사진 조기 준비
    let started = false;

    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) {
        void prepareAvatarOnce();
      }
    });

    if (compact) {
      queueMicrotask(() => {
        if (
          identity.isConnected &&
          identity.closest(
            '#homeScreen:not(.hidden) .frt-social-list > .frt-social-card:first-child'
          )
        ) {
          void prepareAvatarOnce();
        }
      });
    }

    async function prepareAvatarOnce() {
      if (started) return;
      started = true;
      observer.disconnect();

      if (!compact) {
        void loadAvatar(avatar, id, compact);
        return;
      }

      const reveal = () => {
        avatar.style.visibility = '';
      };

      const timer = setTimeout(reveal, 3000);

      try {
        await loadAvatar(avatar, id, true, homeViewer);

        const img = avatar.querySelector('img');
        if (!img) return;

        // 투명 여백 처리로 주소가 바뀌면 최종 사진까지 확인
        for (let i = 0; i < 2; i++) {
          if (!img.complete) {
            await new Promise(resolve => {
              img.addEventListener(
                'load', resolve, { once: true }
              );

              img.addEventListener(
                'error', resolve, { once: true }
              );
            });
          }

          if (img.complete) break;
        }

        await img.decode?.().catch(() => {});

      } finally {
        clearTimeout(timer);
        reveal();
      }
    }

    observer.observe(identity);

    return identity;
  }
  function button(text, action) {
    const node = el('button', text);
    node.type = 'button';
    node.addEventListener('click', action);
    return node;
  }
  function message(error) { console.error('FreeRunTrip social:', error); return '처리하지 못했어요. 잠시 후 다시 시도해 주세요.'; }

    // STEP A-22-6-2 홈피드용 고화질 WebP 생성
    async function frtCreateFeedWebP(blob, fullSize = false) {
    const canvas = document.createElement('canvas');
    const url = URL.createObjectURL(blob);

    try {
      const img = new Image();
      img.src = url;

      await img.decode();

      // STEP 5-7-4-2 고화질 WebP 변환
      //게시용 합성 사진은 원본 해상도 유지
      // 홈피드용 사진은 기존 최대 가로 1080px 유지
     const w = fullSize
      ? img.naturalWidth
      : Math.min(1080, img.naturalWidth);

      if (!w || !img.naturalHeight) return null;

      // 기존 사진 비율 유지
      const h = Math.max(
        1,
        Math.round(
          img.naturalHeight * w / img.naturalWidth
        )
      );

      // 과도한 캔버스 메모리 사용 방지
      if (h > 16383 || w * h > 16000000) {
        return null;
      }

      canvas.width = w;
      canvas.height = h;

      const ctx = canvas.getContext('2d');

      if (!ctx) return null;

      // 고품질 이미지 축소
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';

      ctx.drawImage(img, 0, 0, w, h);

      // WebP 품질 95%
      const feed = await new Promise(resolve => {
        canvas.toBlob(
          resolve,
          'image/webp',
          0.95
        );
      });

      // 변환 실패 또는 원본보다 커진 경우 제외
      if (
        !feed?.size ||
        feed.type !== 'image/webp' ||
        feed.size >= blob.size
      ) {
        return null;
      }

      return feed;

    } catch {
      return null;
    } finally {
      // 임시 메모리 해제
      canvas.width = 0;
      canvas.height = 0;
      URL.revokeObjectURL(url);
    }
  }

    // STEP 5-7-4-3 게시용 합성 사진 고화질 WebP 변환
  async function frtPostBlob(blob) {
    // 일반 JPEG 사진은 기존 형식 유지
    if (blob.type !== 'image/png') return blob;

    // 원본 해상도와 WebP 품질 95% 적용
    // 변환 실패 또는 용량 증가 시 기존 PNG 유지
    return (await frtCreateFeedWebP(blob, true)) || blob;
  }
  // STEP 6-4-1 사진을 선택 순서대로 업로드
  // STEP 5-7-7-7-6-5-D
  // 최근 수정한 대표 사진 한 장만 주소 캐시에 보관
  function frtKeepEditedCover(owner, path, url) {
    for (const [key, entry] of frtCoverCache) {
      if (entry.localEdit) {
        frtCoverCache.delete(key);
      }
    }

    frtCoverCache.set(
      JSON.stringify([owner, path]),
      {
        localEdit: true,
        until: Date.now() + 50 * 60 * 1000,

        request: Promise.resolve({
          data: {
            signedUrl: url
          },
          error: null
        })
      }
    );

    if (frtCoverCache.size > 100) {
      frtCoverCache.delete(
        frtCoverCache.keys().next().value
      );
    }
  }

  async function frtUploadPostPhotos(
    entries,
    owner,
    feedSources = null,
    editedCover = null
  ) {
    if (!Array.isArray(entries) || entries.length < 1 || entries.length > 7) {
      throw new Error('사진은 1~7장까지 게시할 수 있어요.');
    }

    const paths = [];

    // STEP A-22-6-3-2 원본과 경량 파일 관리
    const uploadedFiles = [];

    try {
      if (!owner || (await user()).id !== owner) {
        throw new Error('로그인 계정을 다시 확인해 주세요.');
      }

      for (const { dataUrl, mimeType } of entries) {
        if (
          !['image/png', 'image/jpeg'].includes(mimeType) ||
          !dataUrl?.startsWith('data:' + mimeType + ';base64,')
        ) {
          throw new Error('사진 형식을 확인해 주세요.');
        }

        const blob = await (await fetch(dataUrl)).blob();

        if (!blob.size || blob.size > 15 * 1024 * 1024) {
          throw new Error(
            '빈 사진이나 15MB를 초과하는 사진은 게시할 수 없어요.'
          );
        }

        // STEP 5-7-4-3 게시용 합성 사진 최적화
        const file = await frtPostBlob(blob);

        const ext = file.type === 'image/webp'
          ? 'webp'
          : mimeType === 'image/png' ? 'png' : 'jpg';

        const path = owner + '/' + crypto.randomUUID() + '.' + ext;

        checked(await bucket.upload(path, file, {
          contentType: file.type,
          upsert: false
        }));

        paths.push(path);
        uploadedFiles.push(path);

        // STEP 5-7-7-7-6-5-D
        // 업로드한 대표 WebP 파일 재사용
        if (
          editedCover &&
          paths.length === 1 &&
          file.type === 'image/webp' &&
          file.size <= 2 * 1024 * 1024
        ) {
          editedCover.path = path;
          editedCover.file = file;
        }

                // STEP A-22-6-3-2 홈피드용 WebP 별도 저장
        if (feedSources) {
          try {
            const feed = await frtCreateFeedWebP(blob);

            // STEP 5-7-6-7-7 게시용 원본보다 30% 이상 작을 때만 별도 저장
            if (feed && feed.size * 10 <= file.size * 7) {
              const feedPath = path + '.feed.webp';

              checked(
                await bucket.upload(feedPath, feed, {
                  contentType: 'image/webp',
                  upsert: false
                })
              );

              // 저장 성공한 경량 파일만 관리
              uploadedFiles.push(feedPath);

              // 경량 파일이 존재하는 원본 경로 기록
              feedSources.push(path);
            }

          } catch (error) {
            console.warn(
              '홈피드용 사진 저장 실패. 원본을 사용합니다.',
              error.message
            );
          }
        }
      }

      if ((await user()).id !== owner) {
        throw new Error('계정이 변경됐어요. 다시 게시해 주세요.');
      }

      return paths;

    } catch (error) {
      // STEP A-22-6-3-2 업로드 도중 실패한 파일 정리
      if (uploadedFiles.length) {
        try {
          checked(await bucket.remove(uploadedFiles));
        } catch (cleanupError) {
          console.warn('게시 전 사진 정리 실패', cleanupError);
        }
      }

      throw error;
    }
  }
    // STEP 5-2 기존 사진 경로 재사용 및 새 사진 업로드
  async function frtEditPhotoPaths(
    draft,
    originals,
    isCurrent,
    feedSources,
    editedCover
  ) {
    const { photos, owner } = draft;

    function check() {
      if (!isCurrent()) {
        throw new Error('수정 중인 게시물이나 계정이 변경됐어요.');
      }
    }

    check();

    if (!Array.isArray(photos) || photos.length < 1 || photos.length > 7) {
      throw new Error('사진은 1~7장까지 게시할 수 있어요.');
    }

    const entries = [];
    const paths = [];

    for (const photo of photos) {
      if (!photo.file) {
        if (!originals.includes(photo) ||
            !photo.path?.startsWith(owner + '/')) {
          throw new Error('기존 사진을 다시 확인해 주세요.');
        }

        paths.push(photo.path);
        continue;
      }

      if (photo.kind === 'record') {
        const dataUrl = await new Promise((resolve, reject) => {
          const reader = new FileReader();

          reader.onload = () => resolve(reader.result);

          reader.onerror = reader.onabort = () =>
            reject(new Error('기록 사진을 읽지 못했어요.'));

          reader.readAsDataURL(photo.file);
        });

        entries.push({
          dataUrl,
          mimeType: 'image/png'
        });

      } else {
        const dataUrl = await compressRunPhoto(photo.file);

        entries.push({
          dataUrl,
          mimeType: 'image/jpeg'
        });
      }

      check();
      paths.push(null);
    }

    if (!entries.length) return paths;

    // STEP A-22-6-3-3 수정 중 추가한 사진의 WebP 생성
    const uploaded = await frtUploadPostPhotos(
      entries,
      owner,
      feedSources,
      editedCover
    );

    check();

    let index = 0;

    return paths.map(path => path ?? uploaded[index++]);
  }

    // STEP 5-1 기존 게시물 한 건만 수정
  async function frtUpdateExistingPost(
    draft,
    paths,
    feedSources
  ) {
    const { postId, owner, recordId, updatedAt, visibility, caption } = draft;

    if (
      !postId || !owner || owner === 'guest' ||
      typeof recordId !== 'string' || !recordId.trim() ||
      !updatedAt || !Number.isFinite(Date.parse(updatedAt)) ||
      !['public', 'private'].includes(visibility) ||
      typeof caption !== 'string' || caption.length > 2200 ||
      !Array.isArray(paths) || paths.length < 1 || paths.length > 7 ||
      paths.length !== draft.photos?.length ||
      paths.some(path =>
        typeof path !== 'string' || !path.startsWith(owner + '/')
      )
    ) {
      throw new Error('게시물 정보와 사진을 다시 확인해 주세요.');
    }

    if ((await user()).id !== owner) {
      throw new Error('계정이 변경됐어요. 로그인 계정을 확인해 주세요.');
    }

    const nextTime = Math.max(Date.now(), Date.parse(updatedAt) + 1);

    const post = checked(
      await client.from('frt_social_posts')
        .update({
          image_path: paths[0],
          extra_image_paths: paths.slice(1),

          // STEP A-22-6-3-3
          // 현재 게시물에 남아 있는 경량 사진만 순서대로 유지
          feed_source_paths: paths.filter(
            path => feedSources.includes(path)
          ),

          caption: caption.trim(),
          visibility,
          updated_at: new Date(nextTime).toISOString()
        })
        .eq('id', postId)
        .eq('user_id', owner)
        .eq('source_record_id', recordId)
        .eq('updated_at', updatedAt)
        // STEP 5-7-7-7-1 수정 직후 상세 화면 갱신용 데이터
        .select(
          'id,user_id,source_record_id,image_path,' +
          'extra_image_paths,feed_source_paths,' +
          'caption,visibility,updated_at'
        )
        .maybeSingle()
    );

    if (!post) {
      throw new Error(
        '게시물이 변경되었거나 수정할 수 없어요. 최신 게시물을 다시 확인해 주세요.'
      );
    }

    return post;
  }
  // STEP 5-3 기존 게시물 수정 저장
  window.frtSocialEditPost = async function (draft, originals, isCurrent) {
    const { postId, owner, recordId, updatedAt } = draft;

    if (!isCurrent() || (await user()).id !== owner) {
      throw new Error('로그인 계정을 다시 확인해 주세요.');
    }

    const row = checked(
      await client.from('frt_social_posts')
        .select('id,feed_source_paths')
        .eq('id', postId)
        .eq('user_id', owner)
        .eq('source_record_id', recordId)
        .eq('updated_at', updatedAt)
        .maybeSingle()
    );

    if (!row) {
      throw new Error(
        '게시물이 변경되었거나 수정할 수 없어요. 최신 게시물을 확인해 주세요.'
      );
    }

    // STEP A-22-6-3-3
    // 기존 게시물의 경량 사진 경로 유지
    const feedSources = [
      ...(row.feed_source_paths || [])
    ];

    // STEP 5-7-7-7-6-5-D
    // 재편집한 대표 기록 사진 확인
    const epoch = reactionAccountEpoch;

    const first = draft.photos?.[0];

    const editedCover =
      first?.kind === 'record' && first.file
        ? {}
        : null;

    const paths = await frtEditPhotoPaths(
      draft,
      originals,
      isCurrent,
      feedSources,
      editedCover
    );

    const saved = await frtUpdateExistingPost(
      draft,
      paths,
      feedSources
    );

    // 서버 저장이 성공한 대표 사진만 재사용
    if (
      editedCover?.file &&
      editedCover.path === saved.image_path &&
      saved.user_id === owner &&
      saved.id === postId &&
      epoch === reactionAccountEpoch &&
      isCurrent()
    ) {
      try {
        const url = await new Promise(
          (resolve, reject) => {
            const reader = new FileReader();

            reader.onload = () =>
              resolve(reader.result);

            reader.onerror = reader.onabort = () =>
              reject(reader.error);

            reader.readAsDataURL(
              editedCover.file
            );
          }
        );

        // 사진 준비 중 계정 변경 여부 재확인
        if (
          epoch === reactionAccountEpoch &&
          isCurrent() &&
          owner === frtProfileThumbOwner &&
          url?.startsWith('data:image/webp;base64,')
        ) {
          frtKeepEditedCover(
            owner,
            saved.image_path,
            url
          );
        }

      } catch {
        // 임시 보관 실패 시 기존 다운로드 방식 유지
        // 게시물 저장 및 화면 갱신은 정상 진행
      }
    }

    if (isCurrent()) {
      // STEP 5-7-7-7-2 수정한 상세 게시물 즉시 갱신
      try {
        await draft.applySavedPost?.(saved, isCurrent);
      } catch (error) {
        console.warn('수정 후 상세 화면 갱신 실패', error);
      }

      // 사진 준비 중 계정 및 화면 변경 확인
      if (!isCurrent()) return saved;

      void refresh().catch(error => {
        console.warn('수정 후 홈피드 갱신 실패', error);
      });
    }

    return saved;
  };

    // STEP 6-4-2 공개 범위와 사진 순서 저장
  window.frtSocialPublishPost = async function (draft, entries) {
    const { owner, recordId, visibility, caption, photos } = draft;

    if (visibility !== 'public' && visibility !== 'private') {
      throw new Error('공개 범위를 다시 선택해 주세요.');
    }

    if (
      !owner || owner === 'guest' ||
      typeof recordId !== 'string' || !recordId.trim() ||
      !Array.isArray(photos) || !Array.isArray(entries) ||
      entries.length !== photos.length ||
      entries.some(entry => entry?.recordId !== recordId)
    ) {
      throw new Error('작성 중인 기록과 사진을 다시 확인해 주세요.');
    }

    // STEP A-22-6-3-2 신규 게시물 경량 사진 관리
    const feedSources = [];

    const paths = await frtUploadPostPhotos(
      entries,
      owner,
      feedSources
    );

    const post = checked(
      await client.from('frt_social_posts')
        .upsert({
          user_id: owner,
          source_record_id: recordId,
          image_path: paths[0],
          extra_image_paths: paths.slice(1),

          // STEP A-22-6-3-2 경량 이미지가 있는 원본 경로
          feed_source_paths: feedSources,

          visibility,
          caption: String(caption ?? '').trim().slice(0, 2200),
          updated_at: new Date().toISOString()
        }, { onConflict: 'user_id,source_record_id' })
        .select('id')
        .single()
    );

    try {
      await refresh();
    } catch (error) {
      console.warn('게시 후 피드 새로고침 실패', error);
    }

    return post;
  };

  // Called only by the explicit Publish action; never migrates private records.
  window.frtSocialPublish = async function ({ recordId, dataUrl, caption, owner }) {
    const current = await user();
    if (current.id !== owner) throw new Error('계정이 변경되었습니다. 다시 게시해 주세요.');
    const blob = await (await fetch(dataUrl)).blob();
    if (blob.size > 15728640) throw new Error('게시 이미지가 15MB를 초과합니다.');
    // STEP 5-7-4-3 단일 합성 사진 고화질 WebP 적용
    const file = await frtPostBlob(blob);

    const ext = file.type === 'image/webp'
      ? 'webp'
      : 'png';

    const path = `${current.id}/${crypto.randomUUID()}.${ext}`;

    checked(await bucket.upload(path, file, {
      contentType: file.type,
      upsert: false
    }));
    // Do not delete an upload on an ambiguous network failure: the DB write may have committed.
    const confirmed = await user();
    if (confirmed.id !== current.id) throw new Error('계정이 변경되었습니다. 다시 게시해 주세요.');
    checked(await client.from('frt_social_posts').upsert({
      user_id: current.id, source_record_id: String(recordId), image_path: path,
      caption: String(caption || '').slice(0, 2200), updated_at: new Date().toISOString()
    }, { onConflict: 'user_id,source_record_id' }).select('id').single());
    await refresh();
  };
  const postReactionViews = new Set();
  let reactionAccountEpoch = 0;

  // 같은 게시물을 표시하는 화면들의 반응 갱신
  // STEP 5-7-7-7-6-9-B-1
  // 좋아요·댓글 변경 후 동일 게시물 조회 공유
  async function syncPostReactions(postId) {
    const jobs = [];
    let pending;

    function getSummary() {
      return pending ??= (async () => {
        try {
          const rows = checked(await client.rpc(
            'frt_social_reaction_summary_v1',
            { p_post_ids: [postId] }
          ));

          return rows.find(
            row => row.post_id === postId
          );

        } catch (error) {
          console.warn(
            '반응 갱신 실패',
            error?.code
          );

          return null;
        }
      })();
    }

    for (const view of postReactionViews) {
      if (!view.valid()) {
        postReactionViews.delete(view);
      } else if (
        view.node.isConnected &&
        String(view.postId) === String(postId)
      ) {
        jobs.push(view.refresh(getSummary));
      }
    }

    await Promise.allSettled(jobs);
  }

  // 홈과 프로필에서 함께 사용하는 좋아요·댓글
  async function appendPostReactions(
    post,
    current,
    token,
    container,
    initialSummary = null
  ) {
        const iconsOnly =
      container.classList.contains('frt-profile-reactions');

    function paintReaction(control, kind, count, selected = false) {
      const isLike = kind === 'like';
      const label = isLike ? '좋아요' : '댓글';
      const value = count == null ? '…' : String(count);

      control.setAttribute(
        'aria-label',
        count == null
          ? `${label} 불러오는 중`
          : `${label} ${value}개`
      );

      if (!iconsOnly) {
        control.textContent = isLike
          ? `${selected ? '♥' : '♡'} 좋아요 ${value}`
          : `댓글 ${value}`;
        return;
      }

      const path = isLike
        ? 'M12 20.5L3.7 12.6A5.3 5.3 0 0 1 11.2 5L12 5.8 12.8 5a5.3 5.3 0 0 1 7.5 7.6Z'
        : 'M21 11.5a8.5 8.5 0 0 1-12.6 7.4L3 20.5l1.6-5.4A8.5 8.5 0 1 1 21 11.5Z';

      control.innerHTML = `
        <svg viewBox="0 0 24 24" width="26" height="26"
          fill="${isLike && selected ? 'currentColor' : 'none'}"
          stroke="currentColor" stroke-width="1.8"
          stroke-linecap="round" stroke-linejoin="round"
          aria-hidden="true" focusable="false">
          <path d="${path}"></path>
        </svg>
      `;

      const number = el('span', value);
      number.setAttribute('aria-hidden', 'true');
      control.append(number);
    }
    const valid = () =>
      typeof token === 'function'
        ? token()
        : token === generation;

    const wrap = el('div', undefined, 'frt-post-reactions');
    const status = el('p', '', 'frt-social-status');

    status.setAttribute('role', 'status');

    const actions = el('div', undefined, 'frt-social-actions');
    const panel = el('div');
    const area = el('div');

    area.hidden = true;

    let liked = false;
    let likesRequest = 0;
    let countRequest = 0;

    const like = button('좋아요', async () => {
      like.disabled = true;
      status.textContent = '';

      try {
        const active = await user();

        if (active.id !== current.id || !valid()) return;

        if (liked) {
          checked(
            await client.from('frt_social_likes')
              .delete()
              .eq('post_id', post.id)
              .eq('user_id', current.id)
          );
        } else {
          checked(
            await client.from('frt_social_likes').upsert(
              {
                post_id: post.id,
                user_id: current.id
              },
              {
                onConflict: 'post_id,user_id',
                ignoreDuplicates: true
              }
            )
          );
        }

        if (!valid()) return;

        await syncPostReactions(post.id);
      } catch (error) {
        if (valid()) status.textContent = message(error);
      } finally {
        like.disabled = false;
      }
    });

    // STEP 6-8-2-10-2 좋아요 상태 확인 전 중복 조작 방지
    like.disabled = true;

    async function loadLikes() {
      const request = ++likesRequest;

      const [count, mine] = await Promise.all([
        client.from('frt_social_likes')
          .select('*', { count: 'exact', head: true })
          .eq('post_id', post.id),

        client.from('frt_social_likes')
          .select('user_id')
          .eq('post_id', post.id)
          .eq('user_id', current.id)
      ]);

      checked(count);
      checked(mine);

      if (!valid() || request !== likesRequest) return;

      liked = (mine.data || []).length > 0;

      paintReaction(like, 'like', count.count || 0, liked);
      like.setAttribute('aria-pressed', String(liked));
      like.disabled = false;
    }

    const toggle = button('댓글', async () => {
      if (!valid()) return;

      area.hidden = !area.hidden;

      toggle.setAttribute(
        'aria-expanded',
        String(!area.hidden)
      );

      if (!area.hidden) {
        await comments(post, panel, valid);
      }
    });

    toggle.setAttribute('aria-expanded', 'false');

    const form = el('form');
    const input = el('textarea');

    input.maxLength = 1000;
    input.required = true;
    input.placeholder = '댓글을 남겨보세요';
    input.setAttribute('aria-label', '댓글 내용');

    const submit = el('button', '등록');
    submit.type = 'submit';

    form.append(input, submit);

    form.addEventListener('submit', async event => {
      event.preventDefault();

      const body = input.value.trim();

      if (!body || submit.disabled) return;

      submit.disabled = true;
      status.textContent = '';

      try {
        const active = await user();

        if (active.id !== current.id || !valid()) return;

        checked(
          await client.from('frt_social_comments').insert({
            post_id: post.id,
            user_id: current.id,
            body
          })
        );

        if (!valid()) return;

        input.value = '';

        await syncPostReactions(post.id);
      } catch (error) {
        if (valid()) status.textContent = message(error);
      } finally {
        submit.disabled = false;
      }
    });

    async function loadCount() {
      const request = ++countRequest;

      const result = await client
        .from('frt_social_comments')
        .select('*', { count: 'exact', head: true })
        .eq('post_id', post.id);

      checked(result);

      if (valid() && request === countRequest) {
        paintReaction(toggle, 'comment', result.count || 0);
      }
    }

    // STEP 5-7-7-7-6-9-B-2
    // 좋아요·댓글 변경 후 일괄 조회 결과 반영
    async function refreshReactions(getSummary) {
      try {
        if (getSummary) {
          const seq = ++likesRequest;
          const countSeq = ++countRequest;

          const row = await getSummary();

          // 화면 변경 및 이전 요청 결과 차단
          if (
            !valid() ||
            seq !== likesRequest ||
            countSeq !== countRequest
          ) return;

          if (
            row &&
            typeof row.liked_by_me === 'boolean' &&
            Number.isSafeInteger(row.like_count) &&
            row.like_count >= 0 &&
            Number.isSafeInteger(row.comment_count) &&
            row.comment_count >= 0
          ) {
            // 좋아요 상태 및 개수 반영
            liked = row.liked_by_me;

            paintReaction(
              like,
              'like',
              row.like_count,
              liked
            );

            like.setAttribute(
              'aria-pressed',
              String(liked)
            );

            like.disabled = false;

            // 댓글 개수 반영
            paintReaction(
              toggle,
              'comment',
              row.comment_count
            );

            // 댓글창이 열려 있을 때만 내용 갱신
            if (!area.hidden) {
              await comments(post, panel, valid);
            }

            return;
          }
        }

        // 기존 최초 조회 및 RPC 실패 시 기존 방식 유지
        await Promise.all([
          loadLikes(),
          loadCount(),
          area.hidden
            ? Promise.resolve()
            : comments(post, panel, valid)
        ]);

      } catch (error) {
        if (valid()) {
          status.textContent = message(error);
        }
      }
    }

    area.append(panel, form);
    actions.append(like, toggle);

    if (iconsOnly) {
      paintReaction(like, 'like', null);
      paintReaction(toggle, 'comment', null);

      like.setAttribute('aria-pressed', 'false');
      like.disabled = true;

      actions.classList.add('frt-profile-post-actions');

      container.parentElement
        .querySelector(':scope > .frt-gallery, :scope > .recent-run-photo')
        .after(actions);

      wrap.append(area, status);
    } else {
      wrap.append(actions, area, status);
    }

    container.append(wrap);

    postReactionViews.add({
      node: wrap,
      postId: post.id,
      valid,
      refresh: refreshReactions
    });

    // STEP 5-7-7-7-6-6-B-4
    // 프로필 최초 진입 시 일괄 조회 결과 사용
    if (initialSummary) {
      const rows = await initialSummary;

      // 화면 변경 또는 새로운 갱신 요청 확인
      if (
        !valid() ||
        likesRequest ||
        countRequest
      ) {
        return wrap;
      }

      const row = rows?.get(post.id);

      if (
        row &&
        typeof row.liked_by_me === 'boolean' &&
        Number.isSafeInteger(row.like_count) &&
        row.like_count >= 0 &&
        Number.isSafeInteger(row.comment_count) &&
        row.comment_count >= 0
      ) {
        // 현재 로그인 사용자의 좋아요 상태
        liked = row.liked_by_me;

        // 좋아요 개수 및 선택 상태 반영
        paintReaction(
          like,
          'like',
          row.like_count,
          liked
        );

        like.setAttribute(
          'aria-pressed',
          String(liked)
        );

        like.disabled = false;

        // 댓글 개수 반영
        paintReaction(
          toggle,
          'comment',
          row.comment_count
        );

        return wrap;
      }
    }

    // 홈피드 또는 일괄 조회 실패 시 기존 방식 유지
    await refreshReactions();

    return wrap;
  }
  async function comments(post, panel, token) {
    const isCurrent = () =>
      typeof token === 'function'
        ? token()
        : token === generation;

    // STEP 6-8-2-10-6 댓글 로딩 문구 제거
    panel.replaceChildren();
    try {
      const rows = checked(await client.from('frt_social_comments')
        .select('id,user_id,body,created_at').eq('post_id', post.id)
        .order('created_at', { ascending: false }).order('id').limit(100));
      const authors = await names(rows.map(row => row.user_id));
      if (!isCurrent()) return;
      panel.replaceChildren();
      if (!rows.length) panel.append(el('p', '첫 댓글을 남겨보세요.'));
      for (const row of rows.slice().reverse()) {
        const item = el('p');
        item.append(
          // STEP 5-7-7-7-6-7-B
          // 댓글 작성자 소형 프로필 사진 우선 사용
          accountIdentity(authors, row.user_id, true),
          document.createTextNode(' ' + row.body)
        );
        panel.append(item);
      }
      if (rows.length === 100) panel.prepend(el('p', '최근 댓글 100개를 표시해요.'));
    } catch (error) {
      if (isCurrent()) {
        panel.replaceChildren(el('p', message(error)));
      }
    }
  }

  // STEP 6-8-2-10-4 홈피드 게시물 우선 표시
  function card(
    post,
    current,
    authors,
    token,
    index
  ) {
    const article = el('article', undefined, 'frt-social-card');
        const authorRow = el(
      'div',
      undefined,
      'frt-social-author-row'
    );

    // STEP A-22-4 홈피드 작성자 소형 사진 사용
    authorRow.append(
      accountIdentity(
        authors,
        post.user_id,
        true,
        index === 0 ? current.id : null
      )
    );

    const followStatus = el(
      'p',
      '',
      'frt-social-status'
    );
    followStatus.setAttribute('role', 'status');

    // STEP 6-8-2-10-5 팔로우 조회 실행 준비
    let startFollow = null;

    // 본인 게시물에는 팔로우 버튼을 표시하지 않는다.
    if (post.user_id !== current.id) {
      let following = false;

      const followBtn = button('…', async () => {
        followBtn.disabled = true;
        followStatus.textContent = '';

        try {
          const active = await user();

          if (
            active.id !== current.id ||
            token !== generation
          ) {
            return;
          }

          following =
            followBtn.getAttribute('aria-pressed') === 'true';
          if (following) {
            checked(
              await client
                .from('frt_social_follows')
                .delete()
                .eq('follower_id', current.id)
                .eq('following_id', post.user_id)
            );
          } else {
            checked(
              await client
                .from('frt_social_follows')
                .upsert(
                  {
                    follower_id: current.id,
                    following_id: post.user_id
                  },
                  {
                    onConflict: 'follower_id,following_id',
                    ignoreDuplicates: true
                  }
                )
            );
          }

          if (token !== generation) return;

          await refresh();
        } catch (error) {
          if (token === generation) {
            followStatus.textContent = message(error);
          }
        } finally {
          followBtn.disabled = false;
        }
      });

      followBtn.className = 'frt-social-follow-btn';
      followBtn.disabled = true;
      authorRow.append(followBtn);

      // STEP 6-8-2-10-5 화면 진입 시 팔로우 조회
      startFollow = loadFollowState;

      async function loadFollowState() {
        try {
          const rows = checked(
            await client
              .from('frt_social_follows')
              .select('following_id')
              .eq('follower_id', current.id)
              .eq('following_id', post.user_id)
          ) || [];

          // 이전 화면의 응답 무시
          if (token !== generation) return;

          following = rows.length > 0;

          followBtn.textContent = following
            ? '팔로잉 · 취소'
            : '팔로우';

          followBtn.setAttribute(
            'aria-pressed',
            String(following)
          );

          followBtn.setAttribute(
            'aria-label',
            `${author(authors, post.user_id)} ${
              following ? '팔로우 취소' : '팔로우'
            }`
          );

          followBtn.disabled = false;

        } catch (error) {
          if (token !== generation) return;

          followBtn.textContent = '확인 실패';
          followStatus.textContent = message(error);
        }
      }
    }

    article.append(
      authorRow,
      el('small', new Date(post.created_at).toLocaleString()),
      followStatus
    );
    // STEP 6-8-2-10-4 대표 사진 우선 로딩
    const img = el('img');

    img.alt = '공유한 러닝 기록';
    img.classList.add('frt-post-media');

    // 첫 번째와 두 번째 사진 즉시 로딩
    img.loading = index < 2 ? 'eager' : 'lazy';

    // 첫 번째 사진 다운로드 우선순위 상향
    // STEP A-22-6-8-4
    // 홈피드 첫 번째 사진 다운로드 우선순위 강화
    img.fetchPriority = index === 0 ? 'high' : 'low';

    // STEP 5-7-3-G-2 홈피드 대표 사진 비율 재사용
    const ratioKey = 'frt-home-ratios-v1:' + current.id;
    const photoKey = JSON.stringify([post.id, post.image_path]);

    function readRatios() {
      try {
        const data = sessionStorage.getItem(ratioKey);
        return new Map(JSON.parse(data || '[]'));
      } catch {
        return new Map();
      }
    }

    const savedRatio = readRatios().get(photoKey);

    img.style.aspectRatio =
      Number.isFinite(savedRatio) && savedRatio > 0
        ? 'auto ' + savedRatio
        : 'auto 3 / 4';

    img.addEventListener('load', () => {
      if (
        token !== generation ||
        !img.naturalWidth ||
        !img.naturalHeight
      ) return;

      const ratio = img.naturalWidth / img.naturalHeight;
      if (ratio === savedRatio) return;

      try {
        const ratios = readRatios();
        ratios.set(photoKey, ratio);

        sessionStorage.setItem(
          ratioKey,
          JSON.stringify([...ratios].slice(-100))
        );
      } catch {
        // 저장할 수 없어도 사진 표시는 계속 진행
      }
    }, { once: true });

    // STEP 5-7-3-G-3-5 홈피드 첫 대표 사진 표시
    img.style.transition = 'none';
    img.style.opacity = '0';

    img.addEventListener('load', async () => {
      if (index !== 0) {
        try {
          await img.decode?.();
        } catch {
          // 로딩된 사진은 표시 시도
        }
      }

      if (img.isConnected && token === generation) {
        img.style.opacity = '1';
      }
    }, { once: true });

        // STEP A-22-6-4 대표 사진 WebP 우선 다운로드
    article.append(img);

    async function loadCover() {
      const paths = frtFeedCandidates(
        post,
        post.image_path
      );

      let mounted = false;

            // STEP 5-7-3-G-3-10-4
      // 홈피드 첫 게시물 대표 사진 기기 캐시
      const slot = '/__frt_home_first__';
      let retry = false;

      async function getCover(path) {
        let cache;

        const key = encodeURIComponent(JSON.stringify([
          current.id,
          post.user_id,
          post.id,
          path
        ]));

        // 홈피드 첫 번째 게시물만 기기 캐시 사용
        if (index === 0) {
          try {
            // STEP G-3-10-6 미리 읽은 대표 사진 사용
            if (!retry) {
              const file = await window.frtTakeHomePhoto?.(
                slot,
                key
              );

              if (file) {
                return { file, local: true };
              }
            }

            cache = await caches.open('frt-home-first-v1');

            const hit = retry
              ? null
              : await cache.match(slot);

            if (
              hit?.headers.get('x-frt-key') === key &&
              Number(hit.headers.get('x-frt-until')) > Date.now()
            ) {
              const file = await hit.blob();

              if (file.size) {
                return { file, local: true };
              }
            }
          } catch {
            // 캐시 사용 불가 시 기존 다운로드 진행
          }
        }

        if (token !== generation) return {};

        const signed = await frtCoverUrl(current.id, path);
        const url = signed.data?.signedUrl;

        if (!cache || !url || token !== generation) {
          return { url };
        }

        try {
          const res = await fetch(url, {
            priority: 'high'
          });

          if (!res.ok) return {};

          const file = await res.blob();

          if (file.size) {
            return { file, cache, key };
          }

          return {};
        } catch {
          return { url };
        }
      }

      async function next() {
        if (
          token !== generation ||
          (mounted && !img.isConnected)
        ) return;

        const path = paths.shift();

        // 원본까지 실패한 경우에만 오류 표시
        if (!path) {
          frtGalleryCleanup.get(img)?.();

          img.replaceWith(
            el('p', '사진을 불러오지 못했어요.')
          );

          return;
        }

        // STEP 5-7-3-G-3-10-4
        // 기기 사진 우선 사용
        const { file, local, cache, key, url } =
          await getCover(path);

        if (
          token !== generation ||
          !img.isConnected
        ) return;

        const src = file
          ? URL.createObjectURL(file)
          : url;

        if (!src) {
          frtCoverCache.delete(
            JSON.stringify([current.id, path])
          );

          return next();
        }

        const loaded = () => {
          if (file) URL.revokeObjectURL(src);

          if (
            token !== generation ||
            !img.isConnected
          ) return;

          if (!cache) return;

          const headers = {
            'x-frt-key': key,
            'x-frt-until': String(Date.now() + 3600000)
          };

          cache.put(
            slot,
            new Response(file, { headers })
          ).catch(() => {});
        };

        img.addEventListener('load', loaded, {
          once: true
        });

        // STEP 5-7-3-G-3-10-4
        // 기기 사진 오류 복구 및 기존 슬라이드 유지
        img.onerror = () => {
          img.onerror = null;

          img.removeEventListener('load', loaded);

          if (file) URL.revokeObjectURL(src);

          if (
            token !== generation ||
            !img.isConnected
          ) return;

          if (local) {
            // 기기 사진 오류 시 서버 사진 재시도
            retry = true;

            paths.unshift(path);
          } else {
            // WebP 실패 시 기존 원본 경로 사용
            frtCoverCache.delete(
              JSON.stringify([current.id, path])
            );
          }

          void next();
        };

        img.src = src;

        if (!mounted) {
          mounted = true;

          // 기존 다중 사진 슬라이드 유지
          frtMountGallery(img, {
            ...post,
            viewerId: current.id
          });
        }
      }

      await next();
    }

    if (post.caption) {
      article.append(el('p', post.caption));
    }

    // STEP 6-8-2-10-7-A-11
    // 대표 사진 다운로드 시작 후 부가 정보 요청
    async function startCard() {
      if (token !== generation) return;

      // 대표 사진 주소 발급 및 다운로드 시작
      await loadCover();

      if (token !== generation) return;

      // 팔로우 상태 요청
      if (startFollow) {
        void startFollow();
      }

      // 좋아요 및 댓글 수 요청
      void appendPostReactions(
        post,
        current,
        token,
        article
      ).catch(error => {
        if (token !== generation) return;

        console.error(
          '홈피드 좋아요·댓글 조회 실패:',
          error
        );
      });
    }

    // 첫 두 게시물은 즉시 요청
    if (index < 2) {
      startCard();

    } else {
      // 나머지 게시물은 화면에 가까워질 때 요청
      pendingCards.set(article, startCard);

      cardObserver.observe(article);
    }

    return article;
  }

  // STEP 6-8-2-10-5 대기 중인 게시물 관리
  const pendingCards = new WeakMap();

  // 화면 진입 500px 전부터 게시물 준비
  const cardObserver = new IntersectionObserver(
    entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;

        const node = entry.target;

        // 한 번 요청한 게시물은 관찰 종료
        cardObserver.unobserve(node);

        const start = pendingCards.get(node);

        pendingCards.delete(node);

        // 현재 화면에 존재하는 게시물만 실행
        if (node.isConnected) {
          start?.();
        }
      }
    },
    {
      rootMargin: '500px 0px'
    }
  );

  async function refresh() {
    if (!root) return;

    // 이전 홈피드의 대기 요청 해제
    cardObserver.disconnect();

    stopFeedSeen();

    const token = ++generation;

    const selectedScope = scope;
    const list = root.querySelector('.frt-social-list');

    // STEP 6-8-2-9 홈피드 갱신 중 기존 게시물 유지
    if (
      list.dataset.feedScope !== selectedScope ||
      !list.querySelector('.frt-social-card')
    ) {
      // STEP 6-8-2-10-6 홈피드 로딩 문구 제거
      list.replaceChildren();
    }

    try {
      const session = checked(
        await client.auth.getSession()
      );
      const current = session.session?.user;


      if (token !== generation) return;

      if (!current) {
        list.replaceChildren(
          el('p', '로그인하면 공유 게시물을 볼 수 있어요.')
        );
        return;
      }

      let query = client
        .from('frt_social_posts')
        .select('id,user_id,image_path,extra_image_paths,feed_source_paths,caption,created_at')
        .eq('visibility', 'public')
        .order('created_at', { ascending: false })
        .order('id');

      if (selectedScope === 'following') {
        const follows = checked(
          await client
            .from('frt_social_follows')
            .select('following_id')
            .eq('follower_id', current.id)
        ) || [];

        if (token !== generation) return;

        const ids = follows.map(row => row.following_id);

        if (!ids.length) {
          list.replaceChildren(
            el(
              'p',
              '아직 팔로우한 사용자가 없어요. 둘러보기에서 관심 있는 사용자를 찾아보세요.'
            )
          );
          return;
        }

        query = query.in('user_id', ids).limit(20);
      } else {
        query = query.limit(60);
      }

            // STEP A-22-6-8-30-6
      // 최초 공개 게시물 조회 결과 1회 재사용
      const earlyResult = await window.frtTakeInitialFeed?.(
        current.id,
        selectedScope
      );

      if (token !== generation) return;

      let posts = checked(
        earlyResult ?? await query
      ) || [];


      if (token !== generation) return;

            if (selectedScope === 'recommended') {
        posts = selectRecommendedPosts(
          posts,
          readFeedSeen(current.id)
        );
      }

            // STEP G-3-9-1 홈피드 첫 사진 주소 요청 재사용
      const cover = earlyResult?.frtFirstCover;
      const firstPost = posts[0];

      if (
        cover &&
        selectedScope === 'recommended' &&
        cover.viewer === current.id &&
        firstPost &&
        cover.postId === firstPost.id &&
        cover.path === frtFeedCandidates(
          firstPost, firstPost.image_path
        )[0] &&
        cover.until > Date.now()
      ) {
        const key = JSON.stringify([
          current.id,
          cover.path
        ]);

        const cached = frtCoverCache.get(key);

        if (!cached || cached.until <= Date.now()) {
          frtCoverCache.set(key, cover);

          cover.request.then(result => {
            if (
              !result?.data?.signedUrl &&
              frtCoverCache.get(key) === cover
            ) {
              frtCoverCache.delete(key);
            }
          });
        }
      }
      // STEP 6-8-2-10-7-A-11
      // 작성자 조회 완료를 기다리지 않고 사진 요청 시작
      const authors = new Map();

      const cards = posts.map((post, index) =>
        card(post, current, authors, token, index)
      );

      list.dataset.feedScope = selectedScope;
      list.replaceChildren(...cards);

      // 작성자 이름은 별도로 조회 후 반영
      void names(
        posts.map(post => post.user_id)
      ).then(result => {
        if (token !== generation) return;

        result.forEach((name, id) => {
          authors.set(id, name);
        });

        cards.forEach((node, i) => {
          const name = author(
            authors,
            posts[i].user_id
          );

          node.querySelector(
            '.frt-account-identity-name'
          ).textContent = name;

          const btn = node.querySelector(
            '.frt-social-follow-btn'
          );

          if (btn && !btn.disabled) {
            const on =
              btn.getAttribute('aria-pressed') === 'true';

            btn.setAttribute(
              'aria-label',
              name + (on ? ' 팔로우 취소' : ' 팔로우')
            );
          }
        });

      }).catch(error => {
        console.warn(
          '작성자 이름 조회 실패',
          error
        );
      });

      if (!cards.length) {
        list.append(
          el(
            'p',
            selectedScope === 'following'
              ? '팔로우한 사용자가 아직 공유한 게시물이 없어요.'
              : '아직 공유한 게시물이 없어요. 첫 러닝 이야기를 공개해보세요.'
          )
        );
      }

      // 추천과 팔로잉에서 실제로 본 게시물을 함께 기록
      observeFeedSeen(posts, cards, current.id, token);
      // 홈피드 목록 구성 완료 시각 저장
      recentFeed = {
        token,
        id: current.id,
        at: performance.now()
      };

    } catch (error) {
      if (token === generation) {
        list.replaceChildren(el('p', message(error)));
      }
    }
  }
    function mountProfileFollows() {
    const screen = document.getElementById('profileFeedScreen');
    const count = document.getElementById('profileFollowers');
    const followersBtn =
      document.getElementById('frtProfileFollowersBtn');
    const ownerActions =
      document.getElementById('frtProfileOwnerActions');
    const followingBtn =
      document.getElementById('frtProfileFollowingBtn');

    const dialog = document.getElementById('frtFollowDialog');
    const title = document.getElementById('frtFollowDialogTitle');
    const status = document.getElementById('frtFollowDialogStatus');
    const list = document.getElementById('frtFollowDialogList');
    const more = document.getElementById('frtFollowDialogMore');

    if (
      !screen || !count || !followersBtn || !ownerActions ||
      !followingBtn || !dialog || !title || !status ||
      !list || !more
    ) return;

    // STEP 5-7-7-7-6-10-D-1
    // 팔로워 목록 우측 상단 닫기 버튼
    const closeBtn = document.createElement('button');

    closeBtn.type = 'button';
    closeBtn.id = 'frtFollowersClose';

    closeBtn.setAttribute(
      'aria-label',
      '팔로워 목록 닫기'
    );

    closeBtn.textContent = '×';

    closeBtn.addEventListener('click', () => {
      dialog.close();
    });

    dialog.prepend(closeBtn);

    let accountId = null;
    let accountVersion = 0;
    let countVersion = 0;
    let view = null;

    function clearList() {
      view = null;
      list.replaceChildren();
      status.textContent = '';
      more.hidden = true;
      more.disabled = false;
    }

    function setAccount(id) {
      if (id === accountId) return;

      accountId = id;
      accountVersion++;
      countVersion++;

      clearList();
      if (dialog.open) dialog.close();

      ownerActions.hidden = !id;
      followersBtn.disabled = !id;
      count.textContent = id ? '—' : '0';
    }

    // STEP 5-7-7-7-6-10-B-1
    // 팔로워 수 30초 재사용 및 중복 조회 방지
    let loadedVersion = -1;
    let loadedAt = 0;
    let loadingVersion = -1;

    async function refreshCount(force = false) {
      const id = accountId;
      const ownerVersion = accountVersion;

      // 로그인 전 또는 동일 계정 조회 진행 중
      if (!id || loadingVersion === ownerVersion) return;

      // 최근 30초 이내 조회 성공 결과 유지
      if (
        !force &&
        loadedVersion === ownerVersion &&
        performance.now() - loadedAt < 30000
      ) return;

      loadingVersion = ownerVersion;
      const version = ++countVersion;

      try {
        const value = checked(
          await client.rpc('frt_social_follower_count', {
            target_user_id: id
          })
        );

        // 이전 계정의 응답 적용 방지
        if (version !== countVersion || id !== accountId) return;

        count.textContent = String(value ?? 0);
        followersBtn.title = '팔로워 목록 보기';

        // 정상 조회 완료 시각 저장
        loadedVersion = ownerVersion;
        loadedAt = performance.now();

      } catch (error) {
        if (version !== countVersion || id !== accountId) return;

        // 실패한 조회 결과는 재사용하지 않음
        loadedVersion = -1;

        count.textContent = '—';
        followersBtn.title = '팔로워 수를 불러오지 못했어요.';
        console.error('팔로워 수 조회 실패:', error);

      } finally {
        // 동일 계정의 조회 진행 상태 해제
        if (loadingVersion === ownerVersion) {
          loadingVersion = -1;
        }
      }
    }

    function isCurrent(state) {
      return (
        view === state &&
        dialog.open &&
        accountId === state.owner &&
        accountVersion === state.version
      );
    }

    function setListBusy(state, value) {
      state.busy = value;
      more.disabled = value;
      list.querySelectorAll('button').forEach(node => {
        node.disabled = value;
      });
    }

    async function loadPage(state) {
      if (!isCurrent(state) || state.busy) return;
      setListBusy(state, true);
      status.textContent = '목록을 불러오고 있어요.';

      try {
        const active = await user();
        if (!isCurrent(state)) return;

        if (active.id !== state.owner) {
          setAccount(active.id);
          void refreshCount();
          return;
        }

        let rows;

        if (state.kind === 'followers') {
          rows = checked(
            await client.rpc('frt_social_follower_list', {
              target_user_id: state.owner,
              page_offset: state.offset
            })
          ) || [];
        } else {
          const result = checked(
            await client
              .from('frt_social_follows')
              .select('following_id,created_at')
              .eq('follower_id', state.owner)
              .order('created_at', { ascending: false })
              .order('following_id')
              .range(state.offset, state.offset + 49)
          ) || [];

          rows = result.map(row => ({
            user_id: row.following_id
          }));
        }

        if (!isCurrent(state)) return;

        const authors = await names(rows.map(row => row.user_id));
        if (!isCurrent(state)) return;

        for (const row of rows) {
          if (state.seen.has(row.user_id)) continue;
          state.seen.add(row.user_id);

          const item = el('li');
          item.append(
            // STEP 5-7-7-7-6-7-D
            // 팔로워·팔로잉 소형 프로필 사진 우선 사용
            accountIdentity(authors, row.user_id, true)
          );

          if (state.kind === 'following') {
            const cancel = button('팔로우 취소', async () => {
              if (!isCurrent(state) || state.busy) return;

              setListBusy(state, true);
              status.textContent = '';

              try {
                const activeUser = await user();
                if (!isCurrent(state)) return;

                if (activeUser.id !== state.owner) {
                  setAccount(activeUser.id);
                  void refreshCount();
                  return;
                }

                checked(
                  await client
                    .from('frt_social_follows')
                    .delete()
                    .eq('follower_id', state.owner)
                    .eq('following_id', row.user_id)
                );

                if (!isCurrent(state)) return;

                // 삭제 후 첫 페이지부터 다시 읽어 누락을 방지한다.
                state.offset = 0;
                state.seen.clear();
                list.replaceChildren();
                more.hidden = true;

                setListBusy(state, false);
                await loadPage(state);
                void refresh();
              } catch (error) {
                if (isCurrent(state)) {
                  status.textContent = message(error);
                }
              } finally {
                if (isCurrent(state)) setListBusy(state, false);
              }
            });

            cancel.setAttribute(
              'aria-label',
              `${author(authors, row.user_id)} 팔로우 취소`
            );
            item.append(cancel);
          }

          list.append(item);
        }

        state.offset += rows.length;
        more.hidden = rows.length < 50;
        more.textContent = '더 보기';

        status.textContent = list.children.length
          ? ''
          : state.kind === 'followers'
            ? '아직 팔로워가 없어요.'
            : '아직 팔로우한 계정이 없어요.';
      } catch (error) {
        if (isCurrent(state)) {
          status.textContent = message(error);
          more.hidden = false;
          more.textContent = '다시 시도';
        }
      } finally {
        if (isCurrent(state)) setListBusy(state, false);
      }
    }

    function openList(kind) {
      if (!accountId) return;

      clearList();
      dialog.classList.toggle(
        'frt-following-page',
        kind === 'following'
      );
      title.textContent =
        kind === 'followers' ? '팔로워' : 'Following';
      list.setAttribute('aria-label', title.textContent);

      const state = {
        kind,
        owner: accountId,
        version: accountVersion,
        offset: 0,
        busy: false,
        seen: new Set()
      };

      view = state;
      if (!dialog.open) dialog.showModal();

      void loadPage(state);

      // STEP 5-7-7-7-6-10-B-2
      // 팔로워 목록을 직접 열면 최신 숫자 확인
      void refreshCount(kind === 'followers');
    }

    followersBtn.addEventListener('click', () => {
      openList('followers');
    });

    followingBtn.addEventListener('click', () => {
      openList('following');
    });

    more.addEventListener('click', () => {
      if (view) void loadPage(view);
    });

    dialog.addEventListener('close', () => {
      // 재열림 뒤 도착한 이전 close 이벤트는 무시한다.
      if (!dialog.open) clearList();
    });

    new MutationObserver(() => {
      if (!screen.classList.contains('hidden')) {
        void refreshCount();
      } else if (dialog.open) {
        clearList();
        dialog.close();
      }
    }).observe(screen, {
      attributes: true,
      attributeFilter: ['class']
    });

    ownerActions.hidden = true;
    followersBtn.disabled = true;
    count.textContent = '—';

    client.auth.onAuthStateChange((event, session) => {
      setAccount(session?.user?.id || null);

      // 인증 콜백 바깥에서 DB를 조회한다.
      setTimeout(() => {
        if (!accountId) {
          count.textContent = '0';
        } else {
          void refreshCount();
        }
      }, 0);
    });
  }
    const avatarBucket = client.storage.from('frt-profile-images');
  const avatarRequests = new WeakMap();

  function paintAvatar(node, src) {
  node.classList.add('frt-pin-avatar');

  const pin = el('span', undefined, 'frt-avatar-pin');
  node.replaceChildren(pin);

  if (!src) {
    pin.append(el('span', 'F', 'frt-avatar-letter'));
    return;
  }

  const img = el('img');
  img.alt = '프로필 사진';
  img.crossOrigin = 'anonymous';

  img.addEventListener('error', () => {
    if (node.contains(img)) paintAvatar(node, null);
  }, { once: true });

  img.addEventListener('load', () => {
    if (!node.contains(img)) return;

    try {
      const width = img.naturalWidth;
      const height = img.naturalHeight;
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;

      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.drawImage(img, 0, 0);

      const pixels = ctx.getImageData(
        0, 0, width, height
      ).data;

      let transparent = 0;
      let left = width;
      let top = height;
      let right = -1;
      let bottom = -1;

      for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
          const alpha = pixels[(y * width + x) * 4 + 3];

          if (alpha < 16) transparent++;

          if (alpha > 16) {
            left = Math.min(left, x);
            top = Math.min(top, y);
            right = Math.max(right, x);
            bottom = Math.max(bottom, y);
          }
        }
      }

      // 일반 사진은 기존 마커 모양으로 표시한다.
      if (
        transparent < width * height * 0.01 ||
        right < left ||
        bottom < top
      ) return;

      // 투명 이미지의 바깥 여백만 잘라낸다.
      const cropped = document.createElement('canvas');
      cropped.width = right - left + 1;
      cropped.height = bottom - top + 1;

      const croppedCtx = cropped.getContext('2d');
      if (!croppedCtx) return;

      croppedCtx.drawImage(
        canvas,
        left, top,
        cropped.width, cropped.height,
        0, 0,
        cropped.width, cropped.height
      );

      const croppedUrl = cropped.toDataURL('image/png');

      pin.classList.add('frt-avatar-cutout');
      img.src = croppedUrl;
    } catch (error) {
      console.error('프로필 사진 투명 영역 확인 실패:', error);
    }
  }, { once: true });

  pin.append(img);
  img.src = src;
}

    // STEP 6-7-8 프로필 사진 중복 다운로드 방지
  const avatarCache = new Map();

    // STEP A-22-4 홈피드 소형 프로필 사진 우선 사용
  async function fetchAvatarBlob(owner, compact = false, context = {}) {
    // STEP G-3-10-7
    // 미리 요청한 첫 작성자 사진 정보 재사용
    const early = compact
      ? window.frtTakeHomeAvatarList?.(
          owner,
          context.homeViewer
        )
      : null;

    const result = early ? await early : null;

    const reused =
      Array.isArray(result?.data) &&
      !result.error;

    const files = reused
      ? result.data
      : checked(
          await avatarBucket.list(owner, {
            search: 'avatar',
            limit: 10
          })
        ) || [];

    const original = files.find(
      f => f.name === 'avatar.png'
    ) || files.find(
      f => f.name === 'avatar.jpg'
    );

    if (!original) return null;

    async function download(name) {
      const data = checked(
        await avatarBucket.createSignedUrl(
          owner + '/' + name,
          3600
        )
      );

      const response = await fetch(data.signedUrl, {
        cache: 'no-store'
      });

      if (!response.ok) {
        throw new Error('사진 HTTP ' + response.status);
      }

      const blob = await response.blob();

      if (!blob.size) {
        throw new Error('빈 프로필 사진');
      }

      return blob;
    }

        // STEP 5-7-3-G-3-10-3
    // 홈피드 첫 게시물 작성자 사진 기기 캐시
    async function downloadHomeAvatar(name) {
      // STEP G-3-10-5-3
      // 사진 다운로드 직전 홈피드 요청 연결 확인
      context.started = true;

      const homeViewer = context.homeViewer;

      if (!compact || !homeViewer) return download(name);

      const meta = files.find(f => f.name === name);
      if (!meta?.updated_at) return download(name);

      const slot = '/__frt_home_avatar__';

      const key = encodeURIComponent(JSON.stringify([
        homeViewer, owner, name, meta.id, meta.updated_at
      ]));

      let cache;

      try {
        // STEP G-3-10-6 미리 읽은 작성자 사진 사용
        const ready = await window.frtTakeHomePhoto?.(
          slot,
          key
        );

        if (ready) {
          const bitmap = await createImageBitmap(ready);

          bitmap.close();

          return ready;
        }

        cache = await caches.open('frt-home-first-v1');

        const hit = await cache.match(slot);

        if (
          hit?.headers.get('x-frt-key') === key &&
          Number(hit.headers.get('x-frt-until')) > Date.now()
        ) {
          const blob = await hit.blob();

          if (blob.size) {
            const bitmap = await createImageBitmap(blob);
            bitmap.close();

            return blob;
          }
        }
      } catch {
        // 캐시를 읽지 못하면 기존 다운로드 사용
      }

      const blob = await download(name);

      if (cache) {
        try {
          const headers = {
            'x-frt-key': key,
            'x-frt-until': String(Date.now() + 3600000)
          };

          cache.put(
            slot,
            new Response(blob, { headers })
          ).catch(() => {});
        } catch {
          // 저장에 실패해도 받아온 사진 표시
        }
      }

      return blob;
    }


    const small = files.find(
      f => f.name === 'avatar-192.png'
    );

    // 최신 소형 사진이 있을 때만 사용
    if (
      compact &&
      small &&
      original.name === 'avatar.png' &&
      Date.parse(small.updated_at) >
      Date.parse(original.updated_at)
    ) {
      try {
        const blob = await downloadHomeAvatar(small.name);

        // 손상된 썸네일 확인
        const url = URL.createObjectURL(blob);

        try {
          const probe = new Image();
          probe.src = url;
          await probe.decode();
        } finally {
          URL.revokeObjectURL(url);
        }

        return blob;
      } catch {
        console.warn(
          '소형 프로필 사진을 불러오지 못해 기존 사진을 사용합니다.'
        );
      }
    }

    // 기존 회원 또는 썸네일 오류 시 원본 사용
    return downloadHomeAvatar(original.name);
  }


  function cacheAvatar(owner, promise) {
    const entry = {
      promise,
      until: Date.now() + 300000
    };

    avatarCache.delete(owner);
    avatarCache.set(owner, entry);

    if (avatarCache.size > 20) {
      avatarCache.delete(
        avatarCache.keys().next().value
      );
    }

    return entry;
  }

    // STEP A-22-4 원본과 소형 사진 캐시 분리
  async function loadAvatar(node, owner, compact = false, homeViewer = null) {
    // STEP 5-7-3-F-1
    // 내 프로필 사진 재진입 깜빡임 방지
    const epoch = reactionAccountEpoch;

    const key = compact
      ? owner + '/192'
      : owner;

    const cached = avatarCache.get(key);

    const previous = avatarRequests.get(node);

    // 같은 계정의 유효한 기존 프로필 사진 유지
    if (
      owner &&
      node.classList.contains('frt-avatar-edit') &&
      cached &&
      cached.until > Date.now() &&
      previous?.entry === cached &&
      previous.epoch === epoch &&
      node.querySelector('img')
    ) return;

    const request = { epoch };

    avatarRequests.set(node, request);
    paintAvatar(node, null);

    if (!owner) return;

    let entry = cached;

    // STEP G-3-10-5-3
    // 기존 사진 요청 유지 및 홈피드 캐시 연결
    if (!entry || entry.until <= Date.now()) {
      const context = {
        homeViewer,
        started: false
      };

      entry = cacheAvatar(
        key,
        fetchAvatarBlob(owner, compact, context)
      );

      entry.context = context;

    } else if (
      homeViewer &&
      compact &&
      entry.context
    ) {
      if (!entry.context.started) {
        entry.context.homeViewer = homeViewer;
      }
    }

    request.entry = entry;

    try {
      const blob = await entry.promise;
      const current = avatarCache.get(key);

      if (
        epoch !== reactionAccountEpoch ||
        (current && current !== entry)
      ) return;

      if (!blob) {
        avatarCache.delete(key);
        return;
      }

      if (
        avatarRequests.get(node) !== request ||
        !node.isConnected
      ) return;

      const src = URL.createObjectURL(blob);

      paintAvatar(node, src);

      const img = node.querySelector('img');
      const release = () => URL.revokeObjectURL(src);

      img.addEventListener('load', release, {
        once: true
      });

      img.addEventListener('error', () => {
        release();

        if (avatarCache.get(key) === entry) {
          avatarCache.delete(key);
        }
      }, { once: true });

    } catch (error) {
      if (avatarCache.get(key) === entry) {
        avatarCache.delete(key);
      }

      console.error('프로필 사진 조회 실패:', error);
    }
  }


  async function prepareAvatar(file, maxSide = 1024) {
  if (file.size > 20 * 1024 * 1024) {
    throw new Error('20MB 이하의 사진을 선택해 주세요.');
  }

  const url = URL.createObjectURL(file);
  const img = new Image();

  try {
    await new Promise((resolve, reject) => {
      img.onload = resolve;

      img.onerror = () => reject(
        new Error(
          '사진을 읽지 못했어요. JPG 또는 PNG 사진을 선택해 주세요.'
        )
      );

      img.src = url;
    });

    const width = img.naturalWidth;
    const height = img.naturalHeight;

    if (!width || !height) {
      throw new Error('사진 크기를 확인하지 못했어요.');
    }

    // 원본 비율 유지. 작은 이미지는 강제로 확대하지 않는다.
    const scale = Math.min(1, maxSide / Math.max(width, height));

    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));

    const ctx = canvas.getContext('2d');

    if (!ctx) {
      throw new Error('사진을 처리하지 못했어요.');
    }

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';

    // 정사각형으로 자르지 않고 전체 이미지를 저장한다.
    ctx.drawImage(
      img,
      0,
      0,
      canvas.width,
      canvas.height
    );

    return await new Promise((resolve, reject) => {
      canvas.toBlob(blob => {
        if (blob) {
          resolve(blob);
        } else {
          reject(new Error('사진을 변환하지 못했어요.'));
        }
      }, 'image/png');
    });
  } finally {
    URL.revokeObjectURL(url);
  }
}

  function mountProfileAvatar() {
    const screen =
      document.getElementById('profileFeedScreen');

    const original = screen?.querySelector(
      '.frt-profile-card .hero-avatar'
    );

    if (!original) return;

    const avatar = button('', () => {
      if (!avatar.disabled) input.click();
    });

    avatar.className = 'hero-avatar frt-avatar-edit';
    avatar.setAttribute(
      'aria-label',
      '프로필 사진 선택 또는 변경'
    );
    avatar.title = '눌러서 프로필 사진 변경';
    avatar.disabled = true;

    original.replaceWith(avatar);
    paintAvatar(avatar, null);

    const input = el('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.hidden = true;
    document.body.append(input);

    const status = el('p', '', 'frt-avatar-status');
    status.setAttribute('role', 'status');

    screen.querySelector('.frt-profile-card').after(status);

    let owner = null;
    let version = 0;
    let uploading = false;

    input.addEventListener('change', async () => {
      const file = input.files?.[0];
      input.value = '';

      if (!file || !owner || uploading) return;

      const selectedOwner = owner;
      const selectedVersion = version;

      const isCurrent = () =>
        owner === selectedOwner &&
        version === selectedVersion;

      uploading = true;
      avatar.disabled = true;
      status.textContent = '프로필 사진을 저장하고 있어요.';

      try {
        const blob = await prepareAvatar(file);
        const active = await user();

        if (
          !isCurrent() ||
          active.id !== selectedOwner
        ) return;

        checked(
          await avatarBucket.upload(
             selectedOwner + '/avatar.png',
             blob,
             {
               contentType: 'image/png',
               cacheControl: '0',
               upsert: true
             }
           )
        );
        let savedSmall = null;
        // STEP A-22-3 소형 프로필 사진 별도 저장
        try {
          const small = await prepareAvatar(blob, 192);

          if (!isCurrent()) return;

          checked(await avatarBucket.upload(
            selectedOwner + '/avatar-192.png',
            small,
            {
              contentType: 'image/png',
              cacheControl: '0',
              upsert: true
            }
          ));

          savedSmall = small;

        } catch (error) {
          console.warn(
            '[프로필 썸네일 저장 실패]',
            error.message
          );
        }
        const confirmed = await user();

        if (
          !isCurrent() ||
          confirmed.id !== selectedOwner
        ) return;

        // STEP 6-7-8 변경한 프로필 사진 즉시 반영
        cacheAvatar(
          selectedOwner,
          Promise.resolve(blob)
        );

        // STEP A-22-4 변경한 소형 프로필 사진 즉시 반영
        cacheAvatar(
          selectedOwner + '/192',
          Promise.resolve(savedSmall || blob)
        );
        // STEP 5-7-3-F-1-2
        // 변경한 프로필 사진 재진입 시 그대로 유지
        avatarRequests.set(avatar, {
          epoch: reactionAccountEpoch,
          entry: avatarCache.get(selectedOwner)
        });

        const preview = URL.createObjectURL(blob);
        paintAvatar(avatar, preview);

        const img = avatar.querySelector('img');
        const release = () => URL.revokeObjectURL(preview);

        img.addEventListener('load', release, { once: true });
        img.addEventListener('error', release, { once: true });

        status.textContent = '프로필 사진을 저장했어요.';
      } catch (error) {
        if (isCurrent()) {
          console.error('프로필 사진 저장 실패:', error);

          status.textContent =
            error.message || '사진을 저장하지 못했어요.';
        }
      } finally {
        uploading = false;
        avatar.disabled = !owner;
      }
    });

    client.auth.onAuthStateChange((event, session) => {
      const next = session?.user?.id || null;

      if (next === owner) return;

      owner = next;
      version++;

      avatarRequests.set(avatar, {});
      paintAvatar(avatar, null);
      status.textContent = '';
      avatar.disabled = !owner || uploading;

      const currentVersion = version;

      setTimeout(() => {
        if (currentVersion === version) {
          void prepareMyAvatar();
        }
      }, 0);
    });

    // STEP 5-7-3-F-2 내 프로필 사진 미리 준비
    let loadingVersion = -1;

    async function prepareMyAvatar() {
      if (
        !owner ||
        uploading ||
        loadingVersion === version
      ) return;

      const token = version;
      loadingVersion = token;
      let pin;

      try {
        // 기존 원본 캐시 또는 홈피드 소형 사진 재사용
        const full = avatarCache.get(owner);

        const compact =
          !full || full.until <= Date.now();

        const task = loadAvatar(
          avatar,
          owner,
          compact
        );

        // 사진을 준비하는 동안 기본 F 표시 방지
        const letter = avatar.querySelector(
          '.frt-avatar-letter'
        );

        pin = letter?.parentElement;

        if (pin) pin.style.visibility = 'hidden';

        await task;

      } finally {
        if (pin) pin.style.visibility = '';

        if (loadingVersion === token) {
          loadingVersion = -1;
        }
      }
    }

    new MutationObserver(() => {
      if (
        !screen.classList.contains('hidden') &&
        !screen.classList.contains(
          'frt-viewing-public-profile'
        )
      ) {
        void prepareMyAvatar();
      }
    }).observe(screen, {
      attributes: true,
      attributeFilter: ['class']
    });
  }
    let publicProfileRevision = 0;

  function clearPublicProfile() {
    publicProfileRevision++;

    const screen =
      document.getElementById('profileFeedScreen');

    screen?.classList.remove('frt-viewing-public-profile');
    document.getElementById('frtPublicProfile')?.remove();
  }

  async function openAccountProfile(account) {
    const screen =
      document.getElementById('profileFeedScreen');

    if (
      !screen ||
      !account?.user_id ||
      typeof window.openAppPage !== 'function'
    ) return;

    clearPublicProfile();

    if (!window.frtOpenProfileFromSearch?.()) return;

    if (screen.classList.contains('hidden')) return;

    const request = ++publicProfileRevision;
    const panel = el('section');
    panel.id = 'frtPublicProfile';

    const back = button('', () => {
      clearPublicProfile();
      window.openAppPage('home');
      window.frtRestoreAccountSearch?.();
    });

    back.classList.add('frt-page-back');
    back.setAttribute('aria-label', '계정 검색으로 돌아가기');

    back.innerHTML = `
      <svg
        width="28"
        height="28"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
        focusable="false"
      >
        <path d="M15 5L8 12L15 19"></path>
      </svg>
    `;

    const header = el('div', undefined, 'profile-feed-header');
    header.append(back, el('h2', 'Record Profile Feed'));

    const hero = el(
      'div',
      undefined,
      'hero-card frt-profile-card'
    );

    hero.innerHTML = `
      <div class="hero-overlay">
        <div class="frt-profile-top">
          <div class="hero-avatar">F</div>

          <div class="frt-profile-summary">
            <h2 class="hero-name" tabindex="-1"></h2>

            <div class="frt-profile-stats">
              <div class="frt-profile-stat">
                <strong data-stat="trips">—</strong>
                <span>RunTrip</span>
              </div>

              <div class="frt-profile-stat">
                <strong data-stat="distance">—</strong>
                <span>Running</span>
              </div>

              <div class="frt-profile-stat">
                <strong data-stat="followers">—</strong>
                <span>Followers</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    `;

    const heading = hero.querySelector('.hero-name');
    heading.textContent = account.username;

    const status = el('p', '프로필을 불러오고 있어요.');
    status.setAttribute('role', 'status');

    const list = el('div', undefined, 'frt-profile-post-grid');
    const recent = el('div', undefined, 'recent-feed');

    recent.append(list);

    const ad = el(
      'aside',
      undefined,
      'frt-ad-slot frt-ad-slot--banner'
    );

    ad.setAttribute('aria-label', '광고 공간 미리보기');

    ad.append(
      el('span', '광고 · 미리보기', 'frt-ad-slot-label'),
      el('div', '배너 광고 공간', 'frt-ad-slot-body')
    );

    panel.append(header, hero, status, recent, ad);

    screen.append(panel);

    void loadAvatar(
      hero.querySelector('.hero-avatar'),
      account.user_id
    );

    screen.classList.add('frt-viewing-public-profile');

    heading.focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: 'auto' });

    const isCurrent = () =>
      request === publicProfileRevision &&
      panel.isConnected &&
      !screen.classList.contains('hidden');

    try {
      const current = await user();
      if (!isCurrent()) return;

            try {
        const profiles = checked(
          await client.rpc('frt_social_public_profile', {
            target_user_id: account.user_id
          })
        );

        if (!isCurrent()) return;

        const profile = profiles?.[0];

        if (!profile) {
          throw new Error('계정 정보를 찾을 수 없어요.');
        }

        heading.textContent = profile.username;

        hero.querySelector('[data-stat="trips"]').textContent =
          String(profile.runtrip_count ?? 0);

        hero.querySelector('[data-stat="distance"]').textContent =
          Number(profile.total_distance_km ?? 0).toFixed(1) + 'km';

        hero.querySelector('[data-stat="followers"]').textContent =
          String(profile.follower_count ?? 0);
      } catch (error) {
        if (!isCurrent()) return;

        console.error('공개 프로필 통계 조회 실패:', error);
        status.textContent = '프로필 통계를 불러오지 못했어요.';
      }

      const profileNotice =
        status.textContent === '프로필 통계를 불러오지 못했어요.'
          ? status.textContent
          : '';
      const rows = checked(
        await client
          .from('frt_social_posts')
          .select('id,user_id,image_path,extra_image_paths,caption,created_at')
          .eq('user_id', account.user_id)
          .order('created_at', { ascending: false })
          .order('id')
          .limit(30)
      ) || [];

      if (!isCurrent()) return;

      const cards = await Promise.all(
        rows.map(async post => {
          const article = el(
            'article',
            undefined,
            'feed-card recent-run-card'
          );

          try {
            // STEP 6-7-5 타인 프로필 대표 사진 주소 재사용
            const data = checked(
              await frtCoverUrl(
                current.id,
                post.image_path
              )
            );

            if (!data?.signedUrl) {
              throw new Error('이미지 주소 없음');
            }

            const img = el('img');

            frtProfileMedia.set(img, post);

            img.dataset.frtSocialPostId = String(post.id);
            img.dataset.frtSocialOwner = String(post.user_id);

            img.className = 'recent-run-photo';
            img.alt =
              account.username + '의 기록 게시물';
            img.loading = 'lazy';

            img.addEventListener('error', () => {
              img.replaceWith(
                el('p', '이미지를 불러오지 못했어요.')
              );
            }, { once: true });

            // STEP 6-8-2-3 타인 프로필 고품질 썸네일
            frtBindGridPhoto(
              img,
              data.signedUrl,
              current.id,
              post.image_path
            );

            article.append(img);

          } catch (error) {
            console.error('프로필 이미지 조회 실패:', error);
            article.append(
              el('p', '이미지를 불러오지 못했어요.')
            );
          }

          if (post.caption) {
            article.append(
              el('p', post.caption, 'frt-published-caption')
            );
          }

          article.append(
            el(
              'small',
              new Date(post.created_at).toLocaleDateString(
                document.documentElement.lang || 'ko'
              )
            )
          );

          return article;
        })
      );

      const confirmed = await user();
      if (!isCurrent()) return;

      if (confirmed.id !== current.id) {
        clearPublicProfile();
        return;
      }

      list.replaceChildren(...cards);

      status.textContent = !rows.length
        ? '아직 공개한 게시물이 없어요.'
        : rows.length === 30
          ? '최근 공개 게시물 30개를 표시해요.'
          : '';
      status.textContent = [profileNotice, status.textContent]
        .filter(Boolean)
        .join(' ');
    } catch (error) {
      if (!isCurrent()) return;

      console.error('계정 프로필 조회 실패:', error);

      status.textContent =
        error.message === '로그인이 필요해요.'
          ? error.message
          : '게시물을 불러오지 못했어요. 다시 시도해 주세요.';
    }
  }

  function mountPublicProfile() {
    const screen =
      document.getElementById('profileFeedScreen');

    if (!screen) return;

    new MutationObserver(() => {
      if (
        screen.classList.contains('hidden') &&
        document.getElementById('frtPublicProfile')
      ) {
        clearPublicProfile();
      }
    }).observe(screen, {
      attributes: true,
      attributeFilter: ['class']
    });

    document.querySelectorAll('.app-nav-button').forEach(nav => {
      nav.addEventListener('click', () => {
        if (nav.dataset.pageTarget) {
          clearPublicProfile();
        }
      }, true);
    });

    let accountId;

    client.auth.onAuthStateChange((event, session) => {
      const nextId = session?.user?.id || null;

      if (nextId !== accountId || event === 'SIGNED_OUT') {
        accountId = nextId;
        clearPublicProfile();
      }
    });
  }
    function mountAccountSearch() {
    const trigger =
      document.getElementById('homeAccountSearchBtn');

    if (!trigger) return;

    const dialog = el('section');
    dialog.id = 'frtAccountSearchDialog';
    dialog.hidden = true;
    dialog.setAttribute(
      'aria-labelledby',
      'frtAccountSearchTitle'
    );

    const header = el(
      'div',
      undefined,
      'frt-account-search-header'
    );

    const title = el('h2', '계정 검색');
    title.id = 'frtAccountSearchTitle';

    title.tabIndex = -1;

    const back = button('', () => {
      window.frtCloseAccountSearch?.();
      window.openAppPage('home');
    });

    back.id = 'frtAccountSearchBack';
    back.classList.add('frt-page-back');
    back.setAttribute('aria-label', '홈 피드로 돌아가기');

    back.innerHTML = `
      <svg
        width="28"
        height="28"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
        focusable="false"
      >
        <path d="M15 5L8 12L15 19"></path>
      </svg>
    `;

    header.append(back, title);

    const form = el('form');
    form.className = 'frt-account-search-form';

    const input = el('input');
    input.type = 'search';
    input.placeholder = '아이디 검색';
    input.maxLength = 21;
    input.autocomplete = 'off';
    input.spellcheck = false;
    input.setAttribute('autocapitalize', 'none');
    input.setAttribute('aria-label', '검색할 계정 아이디');
    input.setAttribute('enterkeyhint', 'search');

    const submit = el('button', '검색');
    submit.type = 'submit';

    form.append(input, submit);

    const status = el('p', '찾고 싶은 아이디를 입력해 주세요.');
    status.setAttribute('role', 'status');

    const list = el('ul');
    list.setAttribute('aria-label', '계정 검색 결과');

    dialog.append(header, form, status, list);
    document.body.append(dialog);

    let revision = 0;
    let timer;
    let composing = false;
    let savedScrollTop = 0;

    function hideSearchPage(reset = false) {
      savedScrollTop = dialog.scrollTop;
      input.blur();
      dialog.hidden = true;
      document.body.classList.remove('frt-search-page-open');

      // 진행 중인 검색 응답이 화면을 다시 변경하지 않도록 한다.
      clearTimeout(timer);
      revision++;

      if (reset) {
        list.replaceChildren();
        input.value = '';
        composing = false;
        savedScrollTop = 0;
        status.textContent = '찾고 싶은 아이디를 입력해 주세요.';
      }
    }

    function showSearchPage(restore = false) {
      if (!restore) {
        invalidate();
        input.value = '';
        composing = false;
        savedScrollTop = 0;
        status.textContent = '찾고 싶은 아이디를 입력해 주세요.';
      }

      dialog.hidden = false;
      document.body.classList.add('frt-search-page-open');
      dialog.scrollTop = savedScrollTop;

      window.frtArmDetailBack?.();

      if (restore) {
        title.focus({ preventScroll: true });
      } else {
        input.focus({ preventScroll: true });
      }
    }

    window.frtRestoreAccountSearch = function () {
      showSearchPage(true);
    };

    window.frtCloseAccountSearch = function () {
      if (dialog.hidden) return false;

      hideSearchPage(true);
      trigger.focus({ preventScroll: true });
      return true;
    };

    function invalidate() {
      clearTimeout(timer);
      revision++;
      list.replaceChildren();
    }

    async function search() {
      invalidate();

      const request = revision;
      const query = input.value
        .trim()
        .replace(/^@/, '')
        .toLowerCase();

      if (!query) {
        status.textContent =
          '찾고 싶은 아이디를 입력해 주세요.';
        return;
      }

      if (!/^[a-z0-9_]{1,20}$/.test(query)) {
        status.textContent =
          '영문·숫자·밑줄(_)로 아이디를 검색해 주세요.';
        return;
      }

      status.textContent = '계정을 검색하고 있어요.';

      try {
        await user();

        if (request !== revision || dialog.hidden) return;

        const rows = checked(
          await client.rpc('frt_social_search_accounts', {
            search_text: query
          })
        ) || [];

        if (request !== revision || dialog.hidden) return;

        for (const row of rows) {
          const item = el('li');

          const accountButton = button(
            row.username,
            () => {
              hideSearchPage();
              void openAccountProfile(row);
            }
          );

          accountButton.className = 'frt-account-result';
          accountButton.setAttribute(
            'aria-label',
            row.username + '의 기록 프로필 피드 보기'
          );

          const avatar = el(
            'span',
            undefined,
            'frt-account-result-avatar'
          );

          avatar.setAttribute('aria-hidden', 'true');
          paintAvatar(avatar, null);

          const name = el(
            'span',
            row.username,
            'frt-account-result-name'
          );

          accountButton.replaceChildren(avatar, name);

          item.append(accountButton);
          list.append(item);

          void loadAvatar(avatar, row.user_id);
        }

        status.textContent = rows.length
          ? rows.length === 30
            ? '검색 결과 30개예요. 아이디를 더 입력하면 결과를 좁힐 수 있어요.'
            : `검색 결과 ${rows.length}개예요.`
          : '일치하는 계정이 없어요.';
      } catch (error) {
        if (request !== revision || dialog.hidden) return;

        console.error('계정 검색 실패:', error);
        status.textContent =
          error.message === '로그인이 필요해요.'
            ? error.message
            : '검색하지 못했어요. 잠시 후 다시 시도해 주세요.';
      }
    }

    function scheduleSearch() {
      invalidate();

      if (composing) return;

      status.textContent = input.value.trim()
        ? '검색을 준비하고 있어요.'
        : '찾고 싶은 아이디를 입력해 주세요.';

      timer = setTimeout(search, 300);
    }

    input.addEventListener('input', scheduleSearch);

    input.addEventListener('compositionstart', () => {
      composing = true;
      invalidate();
    });

    input.addEventListener('compositionend', () => {
      composing = false;
      scheduleSearch();
    });

    form.addEventListener('submit', event => {
      event.preventDefault();
      if (!composing) void search();
    });

      trigger.addEventListener('click', () => {
      showSearchPage();
    });

    client.auth.onAuthStateChange((event, session) => {
      if (
        event === 'SIGNED_OUT' ||
        event === 'SIGNED_IN' ||
        !session
      ) {
        hideSearchPage(true);
      }
    });
  }
    // STEP 6-5-13-2 내 기록프로필 서버 게시물 보완
  let ownGridRevision = 0;

  // STEP 6-8-2-8 기기 저장 사진 재사용 관리
  const frtLocalImageKeys = new WeakMap();

    // STEP 8-5-2-4 내 프로필 첫 6장 동시 표시 및 재진입 처리
  const ownGridSnapshots = new WeakMap();
  const ownFirstBatch = 6;

  // 원본 load 중 WebP로 src가 바뀌면 최종 이미지의 디코딩까지 기다린다.
  function prepareOwnPhoto(img) {
    img.loading = 'eager';

    return new Promise(resolve => {
      let finished = false;

      const timer = setTimeout(() => finish(false), 8000);

      function finish(ok) {
        if (finished) return;

        finished = true;
        clearTimeout(timer);

        img.removeEventListener('load', loaded);
        img.removeEventListener('error', failed);

        if (!ok) img.style.display = 'none';

        resolve(ok);
      }

      function failed() {
        finish(false);
      }

      async function loaded() {
        if (finished || !img.complete || !img.naturalWidth) {
          return;
        }

        const src = img.src;

        try {
          await img.decode?.();
        } catch {
          // Safari에서는 실제 이미지 로딩 상태를 다시 확인
        }

        if (src === img.src && img.complete) {
          finish(img.naturalWidth > 0);
        }
      }

      img.addEventListener('load', loaded);
      img.addEventListener('error', failed);

      if (img.complete && img.naturalWidth) {
        void loaded();
      } else if (img.complete && img.hasAttribute('src')) {
        failed();
      }
    });
  }

    // STEP 5-7-3-D-4-4
  // 프로필 버튼을 누르는 순간 첫 서버 조회 시작
  let ownPress = null;

  function readOwnPage(owner, offset) {
    return Promise.all([
      offset === 0 ? user() : null,

      client.from('frt_social_posts')
        .select(
          'id,user_id,source_record_id,image_path,extra_image_paths,feed_source_paths,caption,created_at,updated_at'
        )
        .eq('user_id', owner)
        .order('created_at', { ascending: false })
        .order('id')
        .range(offset, offset + 49)
    ]);
  }

  document.addEventListener('pointerdown', e => {
    ownPress = null;

    if (
      !e.isPrimary ||
      e.button !== 0 ||
      !e.target.closest?.(
        '#profileFeedBtn, [data-page-target="profile"]'
      ) ||
      !document.getElementById(
        'profileFeedScreen'
      )?.classList.contains('hidden') ||
      typeof frtRecordsState === 'undefined'
    ) return;

    const { owner, epoch, ready } = frtRecordsState;

    if (!ready || !owner || owner === 'guest') return;

    const entry = {
      owner,
      epoch,
      at: performance.now(),
      request: readOwnPage(owner, 0)
    };

    ownPress = entry;

    const clear = () => {
      if (ownPress === entry) ownPress = null;
    };

    // STEP 5-7-3-D-4-4-2
    // 정상 응답은 버튼을 누른 시점부터
    // 최대 450ms 동안 재사용
    entry.request.then(([account, result]) => {
      if (account?.id !== owner || result?.error) {
        clear();
      }
    }, clear);

    // 사용하지 않은 조회 결과 자동 정리
    setTimeout(clear, 450);
  }, true);

  document.addEventListener('pointercancel', () => {
    ownPress = null;
  }, true);

  // 동일 계정의 진행 중인 첫 조회만 재사용
  function takeOwnPage(owner, epoch, offset) {
    if (offset !== 0) {
      return readOwnPage(owner, offset);
    }

    const entry = ownPress;
    ownPress = null;

    if (
      entry &&
      entry.owner === owner &&
      entry.epoch === epoch &&
      performance.now() - entry.at < 450
    ) {

      return entry.request;
    }

    return readOwnPage(owner, 0);
  }
  window.frtCompleteOwnGrid = async function (
    grid, owner, epoch, localPosts
  ) {

    const revision = ++ownGridRevision;

    const screen = grid.closest('#profileFeedScreen');

    const snapshot = ownGridSnapshots.get(grid);

    const signature = JSON.stringify(
      localPosts.map(p => [
        p.id,
        p.publishedContentPhotoId,
        p.publishedAt,
        p.publishedCaption
      ])
    );

    // 동일 계정 및 동일 게시물 상태라면 기존 사진 유지
    const keepGrid =
      !!snapshot &&
      snapshot.owner === owner &&
      snapshot.epoch === epoch &&
      snapshot.signature === signature &&
      snapshot.first === grid.firstElementChild;

    if (!keepGrid) {
      ownGridSnapshots.delete(grid);
      grid.replaceChildren();
    }

    const valid = () =>
      revision === ownGridRevision &&
      grid.isConnected &&
      frtRecordsState.owner === owner &&
      frtRecordsState.epoch === epoch &&
      frtRecordsState.ready &&
      screen &&
      !screen.classList.contains('hidden') &&
      !screen.classList.contains('frt-viewing-public-profile');

    await Promise.resolve();

    if (!owner || owner === 'guest' || !valid()) return;

    // STEP 6-4-2 서버 게시물 조회 상태 표시
    const notice = text =>
      grid.replaceChildren(
        el('div', text, 'feed-card small-feed-card')
      );

    try {
      // STEP 5-7-3-C-1 계정 확인 및 게시물 조회 병렬 처리
      // 기존 게시물 중복 방지
      const known = new Map(
        localPosts.map(p => [
          String(p.id),
          Number(p.publishedAt || p.id) || 0
        ])
      );

      const additions = [];
      const serverIds = new Set();

      // STEP 5-7-3-C-2 먼저 준비한 사진 작업 보관
      const earlyPhotos = new WeakMap();

      // 현재 계정의 서버 게시물을 50개씩 조회
      for (let offset = 0; valid(); offset += 50) {
        // STEP 5-7-3-D-4-4
        // 미리 시작한 서버 조회 재사용
        const [account, result] = await takeOwnPage(
          owner,
          epoch,
          offset
        );

        // 화면 및 계정 변경 확인
        if (!valid()) return;

        // 로그인 계정과 현재 기록 소유자 일치 확인
        if (offset === 0 && account?.id !== owner) return;

        const rows = checked(result) || [];

        const batch = [];

        for (const post of rows) {
          const id = String(post.source_record_id);

          if (post.user_id !== owner || serverIds.has(id)) {
            continue;
          }

          serverIds.add(id);

          known.set(
            id,
            Date.parse(post.created_at || post.updated_at) || 0
          );

          batch.push(post);
        }

        // 서버 게시물 대표 사진 불러오기
        for (let i = 0; i < batch.length; i += 6) {
          if (!valid()) return;

          await Promise.all(
            batch.slice(i, i + 6).map(async (post, index) => {
              const order = offset + i + index;

              const card = el(
                'div',
                undefined,
                'feed-card recent-run-card'
              );

              try {
                                // STEP 5-7-2-E-2-B 캐시 확인 후 필요한 주소만 요청
                const image = el(
                  'img',
                  undefined,
                  'recent-run-photo'
                );

                image.dataset.frtSourceRecord =
                  encodeURIComponent(
                    String(post.source_record_id)
                  );

                image.alt = '내 기록 게시물';

                // 첫 6장 즉시 준비
                image.loading =
                  order < ownFirstBatch
                    ? 'eager'
                    : 'lazy';

                // 메모리 → IndexedDB → 서버 순서로 확인
                await frtBindOwnThumb(
                  image,
                  owner,
                  post,
                  order,
                  valid
                );

                // 사진 준비 중 계정 및 화면 변경 확인
                if (!valid()) return;

                card.append(image);

                // STEP 5-7-3-C-2
                // 기기에 저장된 첫 6장 조기 준비
                if (
                  order < ownFirstBatch &&
                  image.dataset.frtCache
                ) {
                  earlyPhotos.set(
                    image,
                    prepareOwnPhoto(image)
                  );
                }

              } catch (error) {
                const key = String(post.source_record_id);

                // 서버에 존재하는 게시물만 기기 사진 활용
                const local = localPosts.find(
                  item => String(item.id) === key
                );

                if (local?.publishedContentPhotoId) {
                  const image = el(
                    'img',
                    undefined,
                    'recent-run-photo'
                  );

                  image.dataset.frtSourceRecord =
                    encodeURIComponent(key);

                  image.dataset.frtContentPhoto =
                    encodeURIComponent(
                      String(local.publishedContentPhotoId)
                    );

                  image.alt = '내 기록 게시물';

                  card.append(image);

                } else {
                  card.append(
                    el('p', '게시물 사진을 불러오지 못했어요.')
                  );
                }
              }

              if (post.caption) {
                card.append(
                  el(
                    'p',
                    post.caption,
                    'frt-published-caption'
                  )
                );
              }

              additions.push({
                order,
                card,
                time: known.get(
                  String(post.source_record_id)
                )
              });
            })
          );
        }

        if (rows.length < 50) break;
      }

      // STEP 6-4-7 서버 목록에 없는 기록만 삭제 이력 확인
      const candidates = [...new Set(
        localPosts
          .filter(item =>
            item.publishedContentPhotoId &&
            item.id != null
          )
          .map(item => String(item.id))
          .filter(id => !serverIds.has(id))
      )];

      // STEP 5-7-3-C-3-3
      // 마지막 삭제 조회와 계정 재확인 병행
      if (!valid()) return;

            // STEP 5-7-3-D-1
      // 기기 사진을 화면 밖에서 먼저 준비
      const localPreview = new Map();

      if (!keepGrid && candidates.length) {
        const ids = new Set(candidates);

        // 기기에 남아 있는 최근 게시물 최대 2장
        const picks = localPosts
          .filter(p =>
            p.publishedContentPhotoId &&
            ids.has(String(p.id))
          )
          .sort((a, b) =>
            known.get(String(b.id)) -
            known.get(String(a.id))
          )
          .slice(0, 2);

        for (const p of picks) {
          const id = String(p.id);

          if (localPreview.has(id)) continue;

          // 실제 화면에 표시하지 않는 임시 영역
          const temp = el('div');

          const img = el(
            'img',
            undefined,
            'recent-run-photo'
          );

          img.dataset.frtContentPhoto =
            encodeURIComponent(
              String(p.publishedContentPhotoId)
            );

          temp.append(img);

          // 기기 저장 사진 준비 및 재사용
          localPreview.set(id, img);

          earlyPhotos.set(
            img,
            prepareOwnPhoto(img)
          );

          frtLoadPublishedContentImages(
            temp,
            valid
          );
        }
      }
      const deletedIds = new Set();

      // 삭제 이력 조회 함수
      const readDeleted = async i => {
        const rows = checked(
          await client
            .from('frt_social_post_deletions')
            .select('source_record_id')
            .eq('user_id', owner)
            .in(
              'source_record_id',
              candidates.slice(i, i + 50)
            )
        );

        if (!Array.isArray(rows)) {
          throw new Error('삭제 이력 조회 실패');
        }

        for (const row of rows) {
          deletedIds.add(
            String(row.source_record_id)
          );
        }
      };

      // 조회 대상이 50개를 넘으면 순차 처리
      let offset = 0;

      while (offset + 50 < candidates.length) {
        await readDeleted(offset);

        if (!valid()) return;

        offset += 50;
      }

      // 마지막 삭제 조회와 계정 재확인 동시 실행
      const [account] = await Promise.all([
        user(),

        offset < candidates.length
          ? readDeleted(offset)
          : null
      ]);

      // 계정 및 화면 상태 최종 검증
      if (!valid() || account?.id !== owner) {
        return;
      }

      function deferIfExpanded() {
        // 게시물 상세 화면을 보고 있다면 닫은 후 갱신
        if (grid.classList.contains('frt-profile-expanded')) {
          const observer = new MutationObserver(() => {
            if (
              !valid() ||
              !grid.classList.contains('frt-profile-expanded')
            ) {
              observer.disconnect();

              if (valid()) {
                window.frtCompleteOwnGrid(
                  grid, owner, epoch, localPosts
                );
              }
            }
          });

          observer.observe(grid, {
            attributes: true,
            attributeFilter: ['class'],
            childList: true
          });

          return true;
        }

        return false;
      }

      if (deferIfExpanded()) return;

      // STEP 6-4-2 보완: 내 기록에만 남은 게시 카드 복원
      // STEP 6-4-7 서버 게시물 및 삭제 이력 제외
      const seen = new Set([
        ...serverIds,
        ...deletedIds
      ]);

      for (const item of localPosts) {
        const key = String(item.id);

        if (!item.publishedContentPhotoId || seen.has(key)) {
          continue;
        }

        seen.add(key);

        const card = el(
          'div',
          undefined,
          'feed-card recent-run-card'
        );

        // STEP 5-7-3-D-1
        // 먼저 준비한 기기 사진이 일치하면 재사용
        const preview = localPreview.get(key);

        const image =
          preview?.dataset.frtContentPhoto ===
          encodeURIComponent(
            String(item.publishedContentPhotoId)
          )
            ? preview
            : el(
                'img',
                undefined,
                'recent-run-photo'
              );

        image.dataset.frtSourceRecord =
          encodeURIComponent(key);

        image.dataset.frtContentPhoto =
          encodeURIComponent(
            String(item.publishedContentPhotoId)
          );

        if (!image.alt) {
          image.alt = '내 기록 게시물';
        }

        card.append(image);

        if (item.publishedCaption) {
          card.append(
            el(
              'p',
              item.publishedCaption,
              'frt-published-caption'
            )
          );
        }

        additions.push({
          card,
          time: known.get(key) || 0
        });
      }

      // STEP 6-4-2 서버 게시물이 없는 경우
      if (!additions.length) {
        notice('아직 게시한 콘텐츠가 없습니다');
        return;
      }

      // 최초 게시 날짜 기준 최신순 정렬
      additions.sort((a, b) =>
        b.time - a.time ||
        (a.order ?? Infinity) - (b.order ?? Infinity)
      );

      // 기존 기기 저장 사진 재사용
      const selector = 'img[data-frt-content-photo]';
      const previous = new Map();

      if (keepGrid) {
        for (const img of grid.querySelectorAll(selector)) {
          const key = frtLocalImageKeys.get(img);

          if (
            key &&
            img.complete &&
            img.naturalWidth &&
            img.style.display !== 'none'
          ) {
            previous.set(key, img);
          }
        }
      }

      const reuse = [];
      const later = [];
      const pending = [];

      additions.forEach(({ card }, index) => {
        const img = card.querySelector('img.recent-run-photo');

        if (!img) return;

        const local = img.matches(selector);

        if (local) {
          const key = JSON.stringify([
            owner,
            epoch,
            img.dataset.frtSourceRecord,
            img.dataset.frtContentPhoto
          ]);

          const old = previous.get(key);

          if (old) {
            reuse.push([img, old]);
            previous.delete(key);
            return;
          }

          frtLocalImageKeys.set(img, key);
        }

        // STEP 5-7-3-C-2 먼저 준비한 사진 재사용
        if (index < ownFirstBatch) {
          pending.push(
            (
              earlyPhotos.get(img) ??
              prepareOwnPhoto(img)
            ).then(ok => {
              if (!ok) {
                card.append(
                  el('p', '사진을 불러오지 못했어요.')
                );
              }
            })
          );

          // STEP 5-7-3-D-1
          // 먼저 준비한 사진의 중복 조회 방지
          if (local && !earlyPhotos.has(img)) {
            frtLoadPublishedContentImages(
              card,
              valid
            );
          }

        } else if (local && !earlyPhotos.has(img)) {
          later.push(card);
        }
      });

      // 첫 사진 6장의 준비가 완료될 때까지 대기
      await Promise.all(pending);

      // 계정 및 화면 상태 최종 확인
      if (!valid() || deferIfExpanded()) return;

      // 기존 사진을 최종 교체 시점까지 유지
      for (const [img, old] of reuse) {
        img.replaceWith(old);
      }

      // STEP 8-5-2-4 준비된 사진을 한 번에 표시
      grid.replaceChildren(
        ...additions.map(item => item.card)
      );

      // 프로필 재진입을 위한 현재 상태 보관
      ownGridSnapshots.set(grid, {
        owner,
        epoch,
        signature,
        first: grid.firstElementChild
      });

      // 첫 6장 이후의 기기 저장 사진 불러오기
      later.forEach(card => {
        frtLoadPublishedContentImages(card);
      });

    } catch (error) {
      if (valid()) {
        console.warn('내 게시물 조회 실패', error);

        // 자동 갱신 실패 시 기존 사진 유지
        if (
          keepGrid &&
          grid.querySelector('img.recent-run-photo')
        ) {
          return;
        }

        if (!grid.classList.contains('frt-profile-expanded')) {
          notice(
            '게시물을 불러오지 못했어요. 프로필을 다시 열어 주세요.'
          );
        }
      }
    }
  };
  // 프로필 사진을 기존 공유 게시물에 연결
  async function getProfilePostLinks(grid, current) {
    const images = Array.from(
      grid.querySelectorAll(
        '.recent-run-card > .recent-run-photo'
      )
    );

    const links = new Map();

    // 다른 계정 프로필: 서버 게시물 ID를 그대로 사용
    if (grid.id !== 'profileRecentRuns') {
      for (const image of images) {
        if (
          image.dataset.frtSocialPostId &&
          image.dataset.frtSocialOwner
        ) {
          links.set(image, frtProfileMedia.get(image) ?? {
            id: image.dataset.frtSocialPostId,
            user_id: image.dataset.frtSocialOwner
          });
        }
      }

      return links;
    }

    // 내 프로필: 원본 기록 ID로 기존 공유 게시물 조회
    const sourceIds = [
      ...new Set(
        images
          .map(image => image.dataset.frtSourceRecord)
          .filter(Boolean)
          .map(value => decodeURIComponent(value))
      )
    ];

    // 한 번에 너무 많은 ID를 보내지 않도록 나누어 조회
    for (let start = 0; start < sourceIds.length; start += 50) {
      const rows = checked(
        await client
          .from('frt_social_posts')
          .select('id,user_id,source_record_id,image_path,extra_image_paths,caption,updated_at')
          .eq('user_id', current.id)
          .in(
            'source_record_id',
            sourceIds.slice(start, start + 50)
          )
      ) || [];

      const postsByRecord = new Map(
        rows.map(post => [
          String(post.source_record_id),
          post
        ])
      );

      for (const image of images) {
        const encoded =
          image.dataset.frtSourceRecord;

        if (!encoded) continue;

        const post = postsByRecord.get(
          decodeURIComponent(encoded)
        );

        if (post) links.set(image, post);
      }
    }

    return links;
  }
    const profileReactionLoads = new WeakMap();

  // STEP 6-5-4 프로필 대표 사진 복원
  function frtRestoreProfilePhotos(grid) {
    grid.querySelectorAll('.frt-gallery img.recent-run-photo')
      .forEach(image => frtGalleryCleanup.get(image)?.());
  }

    // STEP 1-1 게시물 수정 및 삭제 메뉴
  const menuStyle = el('style');

  menuStyle.textContent = `
    /* STEP 8-5-2-3 사진 준비 중 배너 먼저 노출 방지 */
    #profileFeedScreen:not(.frt-viewing-public-profile)
      .recent-feed:has(> #profileRecentRuns:empty)
      + [data-ad-slot="profile-feed-banner"] {
      visibility: hidden;
    }

    #profileRecentRuns.frt-profile-expanded > .recent-run-card {
      position: relative;
    }

    #profileRecentRuns .recent-run-card > button.frt-post-more {
      position: absolute;
      top: 8px;
      right: 8px;
      z-index: 4;
      display: grid;
      place-items: center;
      width: 44px;
      height: 44px;
      min-width: 0;
      margin: 0;
      border: 0;
      padding: 0;
      border-radius: 50%;
      background: rgba(12, 22, 36, .78);
      color: white;
      font: 700 22px/1 system-ui;
      cursor: pointer;
    }

    dialog.frt-post-sheet {
      position: fixed;
      inset: 0;
      margin: auto auto 0;
      width: min(100%, 520px);
      max-width: 100%;
      box-sizing: border-box;
      border: 0;
      border-radius: 22px 22px 0 0;
      background: #fff;
      padding: 12px 16px calc(12px + env(safe-area-inset-bottom, 0px));
    }

    .frt-post-sheet::backdrop {
      background: rgba(9, 22, 40, .46);
    }

    .frt-post-sheet > button {
      display: block;
      width: 100%;
      min-height: 54px;
      border: 0;
      margin: 0;
      background: white;
      color: #182b49;
      font: 600 16px/1.4 system-ui;
      cursor: pointer;
    }

    .frt-post-sheet > .frt-remove {
      color: #bd2339;
      border-top: 1px solid #edf0f4;
    }

    .frt-post-sheet > .frt-cancel {
      background: #eff3f7;
      border-radius: 14px;
    }

    body:has(dialog.frt-post-sheet[open]) {
      overflow: hidden;
    }
  `;

  // STEP PF-A 가로 사진 전체 표시 및 흰색 여백
  menuStyle.textContent += `
    #profileRecentRuns:not(.frt-profile-expanded)
    > .recent-run-card > img.recent-run-photo[data-frt-landscape] {
      object-fit: contain !important;
      object-position: center !important;
      background: #fff !important;
    }
  `;

  document.head.append(menuStyle);

  // 동일 사진에 반복 이벤트 등록 방지
  const frtFitImages = new WeakSet();

  // 가로 사진 자동 구분
  function frtFitLandscape(img) {
    if (frtFitImages.has(img)) return;

    frtFitImages.add(img);

    const update = () => {
      img.toggleAttribute(
        'data-frt-landscape',
        img.naturalWidth > img.naturalHeight
      );
    };

    img.addEventListener('load', update);

    // 이미 캐시에 준비된 사진도 즉시 적용
    if (img.complete) update();
  }

  let postSheet = null;

  // 게시물 관리 메뉴 초기화
  function clearPostMenu(grid) {
    if (grid.id !== 'profileRecentRuns') return;

    postSheet?.close();

    grid.querySelectorAll('.frt-post-more')
      .forEach(node => node.remove());
  }

    // STEP 6-3 본인 게시물 한 건 삭제
  const deletingPosts = new Set();

  async function frtDeleteOwnPost(post, owner, isCurrent) {
    const { id, user_id, source_record_id, updated_at } = post;

    if (!id || !owner || user_id !== owner ||
        source_record_id == null || !updated_at || !isCurrent()) {
      throw new Error('게시물 정보를 다시 확인해 주세요.');
    }

    if (deletingPosts.has(id)) {
      throw new Error('이미 삭제 중인 게시물이에요.');
    }

    deletingPosts.add(id);

    try {
      if ((await user()).id !== owner || !isCurrent()) {
        throw new Error('로그인 계정과 게시물을 다시 확인해 주세요.');
      }

      const deleted = checked(
        await client.from('frt_social_posts')
          .delete()
          .eq('id', id)
          .eq('user_id', owner)
          .eq('source_record_id', source_record_id)
          .eq('updated_at', updated_at)
          .select('id')
          .maybeSingle()
      );

      if (deleted?.id !== id) {
        throw new Error('삭제를 확인하지 못했어요. 새로고침해 주세요.');
      }

      return deleted.id;
    } finally {
      deletingPosts.delete(id);
    }
  }
  // 본인 게시물에만 관리 버튼 추가
  function mountPostMenu(
    grid,
    card,
    post,
    owner,
    currentView,
    updatePhotos
  ) {
    const allowed = () =>
      currentView() &&
      grid.id === 'profileRecentRuns' &&
      card.parentElement === grid &&
      post.id &&
      owner &&
      post.user_id === owner &&
      grid.closest(
        '#profileFeedScreen:not(.hidden):not(.frt-viewing-public-profile)'
      );

    if (!allowed()) return;

    const more = button('···', () => {
      if (!allowed() || postSheet?.open) return;

      const sheet = el(
        'dialog',
        undefined,
        'frt-post-sheet'
      );

      postSheet = sheet;

      sheet.setAttribute('aria-label', '게시물 관리');

      const cancel = button('취소', () => {
        sheet.close();
      });

      cancel.className = 'frt-cancel';
      cancel.autofocus = true;

      // STEP 6-1 게시물 삭제 확인창
      function confirmDelete() {
        if (!allowed() || !sheet.open || postSheet !== sheet) return;

        const title = el('strong', '게시물을 삭제할까요?');

        const info = el(
          'p',
          '게시물과 좋아요, 댓글이 삭제돼요. 운동 기록과 원본 사진은 그대로 남아요.'
        );

        title.id = 'frt-delete-title';
        info.id = 'frt-delete-info';

        info.style.cssText =
          'color:#475569;line-height:1.6;word-break:keep-all;';

        sheet.setAttribute('aria-labelledby', title.id);
        sheet.setAttribute('aria-describedby', info.id);

        // STEP 6-5-1 실제 게시물 삭제 연결
        const epoch = frtRecordsState.epoch;

        const sameAccount = () =>
          frtRecordsState.ready &&
          frtRecordsState.owner === owner &&
          frtRecordsState.epoch === epoch;

        const active = () =>
          sameAccount() &&
          postSheet === sheet &&
          sheet.open &&
          allowed();

        const confirm = button('삭제하기', async () => {
          if (confirm.disabled || !active()) return;

          const recordId = String(post.source_record_id);

          // 삭제 전 게시 정보 상태 보관
          const stamp = frtPostStamp(
            runRecords.find(
              row => String(row.id) === recordId
            )
          );

          // 삭제 중 중복 조작 방지
          confirm.disabled = true;
          cancel.disabled = true;
          confirm.textContent = '삭제 중…';

          // Supabase 게시물 삭제
          try {
            await frtDeleteOwnPost(
              post,
              owner,
              active
            );

          } catch (error) {
            console.error(
              '게시물 삭제 확인 실패',
              error
            );

            if (active()) {
              info.textContent =
                '삭제 결과를 확인하지 못했어요. 닫고 새로고침해 주세요.';

              confirm.hidden = true;
              cancel.textContent = '닫기';
              cancel.disabled = false;
              cancel.focus();
            }

            return;
          }

          if (!sameAccount()) return;

          // 게시물 삭제 후 홈피드 캐시 무효화
          recentFeed = null;
          // 운동 기록과 원본 사진을 유지하고 게시 정보만 정리
          let cleared = false;

          try {
            cleared = await frtClearPublishedRecord(
              owner,
              epoch,
              recordId,
              stamp
            );

          } catch (error) {
            console.error(
              '삭제 후 게시 정보 정리 실패',
              error
            );
          }

          if (!sameAccount()) return;

          if (sheet.open) sheet.close();

          // 내 프로필 갱신
          if (grid.closest(
            '#profileFeedScreen:not(.hidden):not(.frt-viewing-public-profile)'
          )) {
            // STEP 8-5-2-4 삭제된 게시물 재표시 방지
            ownGridSnapshots.delete(grid);
            renderRecordProfileFeed();
          }

          // 홈피드가 열려 있을 때만 즉시 갱신
          const home = document.getElementById(
            'homeScreen'
          );

          if (
            home &&
            !home.classList.contains('hidden')
          ) {
            void refresh();
          }

          // 서버 삭제 성공 후 기기 정리 실패 안내
          if (!cleared) {
            window.alert(
              '게시물은 삭제됐지만 기기의 게시 정보 정리를 완료하지 못했어요.'
            );
          }
        });

        // 삭제 처리 중 ESC 및 기본 닫기 방지
        sheet.addEventListener('cancel', event => {
          if (cancel.disabled) {
            event.preventDefault();
          }
        });

        confirm.className = 'frt-remove';

        sheet.replaceChildren(title, info, confirm, cancel);

        cancel.focus();
      }

            // STEP 2-1 기존 게시물 데이터 불러오기
      async function loadEdit() {
        if (!allowed() || !sheet.open || edit.disabled) {
          return;
        }

        edit.disabled = true;

        const active = () =>
          postSheet === sheet &&
          sheet.open &&
          allowed();

        const info = el(
          'p',
          '게시물을 불러오는 중이에요.'
        );

        info.style.cssText = `
          white-space: pre-wrap;
          overflow-wrap: anywhere;
          color: #182b49;
          max-height: 30vh;
          overflow: auto;
        `;

        sheet.replaceChildren(info, cancel);

        cancel.focus();

        try {
          // 기존 운동 기록 ID 확인
          const recordId = String(
            post.source_record_id
          );

          // STEP 2-2 본인 게시물의 최신 정보 조회
          const row = checked(
            await client
              .from('frt_social_posts')
              .select(
                'id,user_id,source_record_id,image_path,extra_image_paths,feed_source_paths,caption,visibility,updated_at'
              )
              .eq('id', post.id)
              .eq('user_id', owner)
              .eq('source_record_id', recordId)
              .single()
          );

          if (!active()) return;

          const extra = row?.extra_image_paths ?? [];

          // 게시물 소유자 및 데이터 검증
          if (
            !row ||
            row.id !== post.id ||
            row.user_id !== owner ||
            String(row.source_record_id) !== recordId ||
            !['public', 'private'].includes(row.visibility) ||
            !Array.isArray(extra) ||
            extra.length > 6
          ) {
            throw new Error(
              '게시물 정보 확인 실패'
            );
          }

          // STEP 2-3 기존 사진 순서 유지
          const paths = frtPostPaths(row);

          if (paths.length !== 1 + extra.length) {
            throw new Error(
              '사진 경로 확인 실패'
            );
          }

          // STEP 5-7-6-7-4 수정 화면 사진 선택
          const editPhotos = await Promise.all(
            paths.map(async (path, i) => {
              const previewPath =
                frtFeedCandidates(row, path)[0];

              // 기존 50분 사진 주소 캐시 재사용
              const original = async () =>
                checked(
                  await frtCoverUrl(owner, path)
                ).signedUrl;

              // 두 번째 사진부터 경량 WebP 우선 사용
              if (i > 0 && previewPath !== path) {
                const result =
                  await frtCoverUrl(owner, previewPath);

                if (result.data?.signedUrl) {
                  return {
                    path,
                    previewPath,
                    url: result.data.signedUrl,
                    loadOriginal: original
                  };
                }
              }

              // 대표 사진 또는 경량 파일이 없는 사진
              return {
                path,
                previewPath,
                url: await original()
              };
            })
          );

          // 로그인 계정이 변경되었는지 재확인
          const current = await user();

          if (!active() || current.id !== owner) {
            return sheet.close();
          }

          // STEP 2-5 기존 운동 기록 연결 확인
          const record =
            frtRecordsState.ready &&
            frtRecordsState.owner === owner &&
            runRecords.find(
              item => String(item.id) === recordId
            );

          // STEP 2-6 게시물 수정용 데이터 구성
          const draft = {
            postId: row.id,
            owner,
            recordId,
            updatedAt: row.updated_at,
            caption: row.caption ?? '',
            visibility: row.visibility,

            // STEP 5-7-6-7-4 경량 사진 및 원본 연결
            photos: editPhotos,

            // STEP 5-7-7-7-3 게시글 및 사진 즉시 갱신
            async applySavedPost(saved, isCurrent) {
              if (
                !allowed() ||
                saved?.id !== post.id ||
                saved.user_id !== owner ||
                String(saved.source_record_id) !== recordId
              ) return;

              const host = card.querySelector(
                ':scope > .frt-profile-reactions'
              );
              if (!host) return;

              const old = card.querySelector(
                ':scope > .frt-published-caption'
              );

              if (saved.caption) {
                const next = el(
                  'p', saved.caption, 'frt-published-caption'
                );

                if (old) old.replaceWith(next);
                else host.before(next);
              } else {
                old?.remove();
              }

              // 수정한 게시물 사진만 갱신
              await updatePhotos(
                saved,
                isCurrent,
                this.photos[0]
              );
            }
          };

                    // STEP 3R 기존 게시글 작성 화면에 연결
          if (
            typeof window.frtOpenExistingPost !== 'function'
          ) {
            info.textContent =
              '수정 화면을 찾지 못했어요. 새로고침해 주세요.';

            return;
          }

          // 게시물 관리 하단 메뉴 닫기
          sheet.close();

          try {
            // 기존 게시글 작성 페이지를 수정 모드로 열기
            window.frtOpenExistingPost(
              draft,
              record,
              more
            );

          } catch (error) {
            console.error(
              '게시물 수정 화면 열기 실패',
              error
            );

            window.alert(
              '수정 화면을 열지 못했어요. 로그인과 동기화 상태를 확인해 주세요.'
            );
          }

        } catch (error) {
          if (!active()) return;

          info.textContent =
            '게시물을 불러오지 못했어요. 닫고 다시 시도해 주세요.';

          console.error(
            'STEP 2',
            error.message
          );
        }
      }

      const edit = button(
        '게시물 수정',
        loadEdit
      );

      const remove = button(
        '게시물 삭제',
        confirmDelete
      );

      remove.className = 'frt-remove';

      sheet.append(edit, remove, cancel);

      // 메뉴 바깥 영역을 누르면 닫기
      sheet.addEventListener('click', event => {
        if (event.target !== sheet || cancel.disabled) return;

        const rect = sheet.getBoundingClientRect();

        if (
          event.clientY < rect.top ||
          event.clientY > rect.bottom ||
          event.clientX < rect.left ||
          event.clientX > rect.right
        ) {
          sheet.close();
        }
      });

      sheet.addEventListener('close', () => {
        sheet.remove();

        if (postSheet === sheet) {
          postSheet = null;
        }
      }, { once: true });

      document.body.append(sheet);

      sheet.showModal();
    });

    more.className = 'frt-post-more';

    more.setAttribute('aria-label', '게시물 관리');
    more.setAttribute('aria-haspopup', 'dialog');

    card.append(more);
  }
  async function mountProfileReactions(grid) {
    clearPostMenu(grid);
    frtRestoreProfilePhotos(grid);
    const run =
      (profileReactionLoads.get(grid) || 0) + 1;

    profileReactionLoads.set(grid, run);

    const epoch = reactionAccountEpoch;

    const valid = () =>
      grid.isConnected &&
      grid.classList.contains('frt-profile-expanded') &&
      profileReactionLoads.get(grid) === run &&
      reactionAccountEpoch === epoch;

    for (const view of postReactionViews) {
      if (!view.valid()) {
        postReactionViews.delete(view);
      }
    }

    const hosts = new Map();

    grid.querySelectorAll(
      ':scope > .recent-run-card'
    ).forEach(card => {
      card.querySelectorAll(
        ':scope > .frt-profile-reactions, :scope > .frt-profile-post-actions'
      ).forEach(node => node.remove());

      const image = card.querySelector(
        ':scope > .recent-run-photo'
      );

      if (!image) return;

      const host = el(
        'div',
        undefined,
        'frt-profile-reactions'
      );

      host.append(
        el('p', '좋아요·댓글을 불러오고 있어요.')
      );

      card.append(host);
      hosts.set(image, host);
    });

    try {
      const current = await user();

      if (!valid()) return;

      const links = await getProfilePostLinks(
        grid,
        current
      );

      if (!valid()) return;

      const confirmed = await user();

      if (
        !valid() ||
        confirmed.id !== current.id
      ) {
        return;
      }

      // STEP 5-7-7-7-6-6-B-4
      // 조회할 게시물 ID 중복 제거
      const ids = [
        ...new Set(
          Array.from(
            links.values(),
            post => post.id
          ).filter(Boolean)
        )
      ];

      // 게시물 전체의 좋아요 및 댓글 정보를
      // 한 번의 RPC 요청으로 조회
      const initialSummary = ids.length
        ? (async () => {
            try {
              const rows = checked(
                await client.rpc(
                  'frt_social_reaction_summary_v1',
                  {
                    p_post_ids: ids
                  }
                )
              );

              // 게시물 ID별 조회 결과 연결
              return new Map(
                rows.map(row => [
                  row.post_id,
                  row
                ])
              );

            } catch (error) {
              console.warn(
                '반응 일괄 조회 실패',
                error?.code
              );

              // 일괄 조회 실패 시 기존 방식 사용
              return null;
            }
          })()
        : null;

      await Promise.all(
        Array.from(hosts, async ([image, host]) => {
          const currentView = () =>
            valid() &&
            host.isConnected &&
            image.closest('.recent-run-card') === host.parentElement;

          if (!currentView()) return;

          host.replaceChildren();

          const post = links.get(image);

          if (!post) {
            host.append(
              el(
                'p',
                '연결된 공유 게시물이 없어 좋아요·댓글을 표시할 수 없어요.'
              )
            );
            return;
          }

                    // STEP 6-5-4 프로필 게시물 사진 슬라이드
          // STEP 5-5 수정한 최신 캡션 반영
          if (
            grid.id === 'profileRecentRuns' &&
            post.user_id === current.id &&
            post.caption !== undefined
          ) {
            const old = host.parentElement.querySelector(
              ':scope > .frt-published-caption'
            );

            if (post.caption) {
              const next = el(
                'p',
                post.caption,
                'frt-published-caption'
              );

              if (old) {
                old.replaceWith(next);
              } else {
                host.before(next);
              }

            } else {
              old?.remove();
            }
          }

          // STEP 6-7-5 프로필 다중 사진 캐시 연결
          frtMountGallery(image, {
            ...post,
            viewerId: current.id
          });

          // STEP 5-7-7-7-3 수정한 게시물 사진 즉시 갱신
          mountPostMenu(
            grid,
            host.parentElement,
            post,
            current.id,
            currentView,

            async (saved, isCurrent, first) => {
              const before = frtPostPaths(post);
              const after = frtPostPaths(saved);

              // 연속 수정 및 삭제 시 최신 수정 시간 사용
              post.updated_at = saved.updated_at;

              // 사진 변경이 없으면 기존 화면 유지
              if (
                JSON.stringify(before) ===
                JSON.stringify(after)
              ) return;

              // 대표 사진이 변경된 경우만 교체
              if (before[0] !== after[0]) {
                let src;

                // 재편집한 기록 사진은 기기 파일 활용
                if (first?.kind === 'record' && first.file) {
                  src = await new Promise((resolve, reject) => {
                    const reader = new FileReader();

                    reader.onload = () =>
                      resolve(reader.result);

                    reader.onerror = reader.onabort = () =>
                      reject(
                        new Error('기록 사진 읽기 실패')
                      );

                    reader.readAsDataURL(first.file);
                  });

                } else {
                  // 기존 사진 주소 캐시 재사용
                  src = checked(
                    await frtCoverUrl(
                      current.id,
                      after[0]
                    )
                  ).signedUrl;
                }

                // 기존 사진을 유지하면서 새 사진 준비
                const next = new Image();

                next.className = 'recent-run-photo';
                next.alt = image.alt;

                next.dataset.frtSourceRecord =
                  image.dataset.frtSourceRecord;

                next.src = src;

                // 사진 준비 완료까지 대기
                await next.decode();

                // 계정 및 상세 화면 상태 재확인
                if (!isCurrent() || !currentView()) return;

                // 기존 사진 슬라이드 정리
                frtGalleryCleanup.get(image)?.();

                // 준비가 완료된 대표 사진으로 교체
                image.replaceWith(next);

                image = next;

                // 변경된 대표 사진 상태 연결
                frtThumbStates.set(image, {
                  epoch: reactionAccountEpoch,
                  original: src,
                  expanded: true,
                  thumb: null
                });

                // 상세 화면 사진 관찰 기능 다시 연결
                frtSetGridMode(
                  grid,
                  true,
                  host.parentElement
                );
              }

              // 최신 게시물 정보 유지
              Object.assign(post, saved);

              // 변경된 사진 순서 및 개수 반영
              frtMountGallery(image, {
                ...post,
                viewerId: current.id
              });
            }
          );

          await appendPostReactions(
            post,
            current,
            currentView,
            host,
            initialSummary
          );
        })
      );
    } catch (error) {
      if (!valid()) return;

      console.error('프로필 반응 조회 실패:', error);

      for (const host of hosts.values()) {
        if (!host.isConnected) continue;

        host.replaceChildren(
          el('p', '좋아요·댓글을 불러오지 못했어요.')
        );

        host.append(
          button('다시 시도', () => {
            void mountProfileReactions(grid);
          })
        );
      }
    }
  }
    function mountInlineProfileFeed() {
    const screen =
      document.getElementById('profileFeedScreen');

    if (!screen || screen.dataset.inlinePostsReady) return;

    screen.dataset.inlinePostsReady = 'true';

    let active = null;

    const selector =
      '#profileRecentRuns, #frtPublicProfile .frt-profile-post-grid';
          let captionFrame = 0;
    let captionNumber = 0;

    function refreshProfileCaptions(grid, reset = false) {
      if (
        !grid?.isConnected ||
        !grid.classList.contains('frt-profile-expanded')
      ) {
        return;
      }

      grid.querySelectorAll(
        ':scope > .recent-run-card > .frt-published-caption'
      ).forEach(caption => {
        let text = caption.querySelector(':scope > .frt-caption-text');
        let toggle = caption.querySelector(':scope > .frt-caption-toggle');

        if (!text || !toggle) {
          text = el('span', caption.textContent, 'frt-caption-text');
          text.id = `frt-post-caption-${++captionNumber}`;

          toggle = button('더 보기', () => {
            const expanded =
              toggle.getAttribute('aria-expanded') !== 'true';

            caption.dataset.frtCaptionExpanded = String(expanded);
            toggle.setAttribute('aria-expanded', String(expanded));
            toggle.textContent = expanded ? '접기' : '더 보기';

            if (!expanded) {
              const headerBottom = screen
                .querySelector('.frt-profile-list-bar')
                ?.getBoundingClientRect().bottom || 0;

              if (caption.getBoundingClientRect().top < headerBottom) {
                caption.scrollIntoView({
                  block: 'start',
                  behavior: 'auto'
                });
              }
            }
          });

          toggle.className = 'frt-caption-toggle';
          toggle.hidden = true;
          toggle.setAttribute('aria-expanded', 'false');
          toggle.setAttribute('aria-controls', text.id);

          caption.dataset.frtCaptionExpanded = 'false';
          caption.replaceChildren(text, toggle);
        }

        if (!text.getClientRects().length) return;

        const lineHeight = parseFloat(
          getComputedStyle(text).lineHeight
        );

        if (!Number.isFinite(lineHeight) || lineHeight <= 0) {
          return;
        }

        const wasExpanded =
          !reset && toggle.getAttribute('aria-expanded') === 'true';

        // 전체 글 높이를 측정한 뒤 표시 상태를 복원한다.
        caption.dataset.frtCaptionExpanded = 'true';

        const needsToggle =
          text.scrollHeight > lineHeight * 3 + 1;

        const expanded = needsToggle && wasExpanded;

        caption.dataset.frtCaptionExpanded = String(expanded);
        toggle.hidden = !needsToggle;
        toggle.setAttribute('aria-expanded', String(expanded));

        const label = expanded ? '접기' : '더 보기';

        if (toggle.textContent !== label) {
          toggle.textContent = label;
        }
      });
    }

    function scheduleCaptionLayout() {
      if (captionFrame) return;

      captionFrame = requestAnimationFrame(() => {
        captionFrame = 0;

        if (!active || screen.classList.contains('hidden')) {
          return;
        }

        refreshProfileCaptions(active.grid);
      });
    }

    // 사진 격자로 돌아오기
    function collapse(restore = true) {
      if (!active) return;

      const saved = active;

      // STEP 5-7-2-E-2-D-1-F
      // 상세 게시물 위치 보정 종료
      saved.stopAlign?.();

      active = null;

      clearPostMenu(saved.grid);
      frtRestoreProfilePhotos(saved.grid);

      saved.grid.classList.remove('frt-profile-expanded');

      // STEP 6-8-2-2 프로필 격자 썸네일 복원
      frtSetGridMode(saved.grid, false);

      saved.bar.remove();

      if (restore) {
        requestAnimationFrame(() => {
          if (!saved.grid.isConnected) return;

          for (const item of saved.positions) {
            item.node.scrollTop = item.top;
            item.node.scrollLeft = item.left;
          }

          window.scrollTo(saved.x, saved.y);

          if (saved.card.isConnected) {
            saved.card.focus({ preventScroll: true });
          }
        });
      }
    }

    // 기존 격자를 세로 목록으로 전환
    function open(card, grid) {
      if (active?.grid === grid) return;

      collapse(false);

      const positions = [];

      for (
        let node = grid.parentElement;
        node;
        node = node.parentElement
      ) {
        positions.push({
          node,
          top: node.scrollTop,
          left: node.scrollLeft
        });
      }

      const bar = el(
        'div',
        undefined,
        'frt-profile-list-bar'
      );

      const back = button('', () => collapse());

      back.setAttribute(
        'aria-label',
        '프로필 게시물 목록으로 돌아가기'
      );

      back.innerHTML = `
        <svg viewBox="0 0 24 24" width="28" height="28"
          fill="none" stroke="currentColor" stroke-width="2"
          stroke-linecap="round" stroke-linejoin="round"
          aria-hidden="true" focusable="false">
          <path d="M15 5L8 12L15 19"></path>
        </svg>
      `;

      bar.append(back, el('strong', '게시물'));

      active = {
        grid,
        card,
        bar,
        positions,
        x: window.scrollX,
        y: window.scrollY
      };

      grid.before(bar);
      grid.classList.add('frt-profile-expanded');

      // STEP 5-7-2-E-2-D-1 선택한 게시물 원본 우선 표시
      frtSetGridMode(grid, true, card);

      refreshProfileCaptions(grid, true);

      // STEP 5-7-2-E-2-D-1-F
      // 상세 게시물 초기 위치 안정화
      const view = active;
      const loading = mountProfileReactions(grid);

      function alignCard() {
        if (active === view && card.isConnected) {
          card.scrollIntoView({
            block: 'start',
            behavior: 'instant'
          });
        }
      }

      // 최초 화면 위치 즉시 정렬
      alignCard();

      // 내 기록프로필피드에만 적용
      if (grid.id !== 'profileRecentRuns') return;

      const photo = card.querySelector(
        'img.recent-run-photo'
      );

      if (!photo) return;

      // 제목 하단과 사진 상단 사이의 거리
      const gap = () =>
        photo.getBoundingClientRect().top -
        bar.getBoundingClientRect().bottom;

      // 마지막 게시물 등 최초 정렬이 제한된 경우 유지
      if (Math.abs(gap()) > 1) return;

      const control = new AbortController();

      // 좋아요, 댓글, 갤러리 구성 과정 감지
      const watch = new MutationObserver(() => {
        if (
          active !== view ||
          !photo.isConnected ||
          screen.classList.contains('hidden')
        ) {
          stop();
          return;
        }

        // 위치가 변경된 경우에만 재정렬
        if (Math.abs(gap()) > 1) {
          alignCard();
        }
      });

      // 위치 관찰 및 이벤트 종료
      function stop() {
        watch.disconnect();
        control.abort();
      }

      view.stopAlign = stop;

      // 사용자가 직접 조작하면 자동 정렬 종료
      for (const type of [
        'wheel',
        'touchstart',
        'pointerdown',
        'keydown'
      ]) {
        window.addEventListener(type, stop, {
          capture: true,
          passive: true,
          signal: control.signal
        });
      }

      watch.observe(grid, {
        childList: true,
        subtree: true
      });

      // 게시물 부가 정보 구성 완료 후 관찰 종료
      void loading.then(stop, stop);
    }

    function activate(event) {
      if (
        event.type === 'keydown' &&
        !['Enter', ' '].includes(event.key)
      ) {
        return;
      }

      if (
        event.target.closest(
          'button, a, input, textarea'
        )
      ) {
        return;
      }

      const card =
        event.target.closest('.recent-run-card');

      const grid = card?.parentElement;

      if (
        !grid?.matches(selector) ||
        !card.querySelector('img')
      ) {
        return;
      }

      if (
        grid.classList.contains('frt-profile-expanded')
      ) {
        return;
      }

      event.preventDefault();
      open(card, grid);
    }

    function prepare() {
      if (
        active &&
        (
          !active.card.isConnected ||
          screen.classList.contains('hidden') ||
          (
            active.grid.id === 'profileRecentRuns' &&
            screen.classList.contains(
              'frt-viewing-public-profile'
            )
          )
        )
      ) {
        collapse(false);
      }

      screen.querySelectorAll(selector).forEach(grid => {
        grid.querySelectorAll(
          ':scope > .recent-run-card'
        ).forEach(card => {
          if (!card.querySelector('img')) return;

          // STEP PF-A 내 기록프로필피드 가로 사진 자동 맞춤
          if (grid.id === 'profileRecentRuns') {
            const photo = card.querySelector(
              'img.recent-run-photo'
            );

            if (photo) frtFitLandscape(photo);
          }

          card.tabIndex = 0;

          if (
            grid.classList.contains('frt-profile-expanded')
          ) {
            card.removeAttribute('role');
            card.removeAttribute('aria-label');
          } else {
            card.setAttribute('role', 'button');
            card.setAttribute(
              'aria-label',
              '게시물을 세로 목록으로 보기'
            );
          }
        });
      });
    }

    screen.addEventListener('click', activate);
    screen.addEventListener('keydown', activate);

        new MutationObserver(() => {
      prepare();
      scheduleCaptionLayout();
    }).observe(screen, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['class']
    });

    window.addEventListener('resize', scheduleCaptionLayout);
    document.fonts?.ready.then(scheduleCaptionLayout);

    prepare();
  }
  function mount() {
    mountInlineProfileFeed();
    mountProfileFollows();
    mountProfileAvatar();
    mountPublicProfile();
    mountAccountSearch();

    const anchor = document.getElementById('frtHomeFeedRoot');
    if (!anchor) return;
    const style = el('style');
    style.textContent = `.frt-social{margin-top:24px}.frt-social nav,.frt-social-actions{display:flex;gap:10px;margin:12px 0;flex-wrap:wrap}.frt-social button{padding:10px 14px;border:1px solid #d1d5db;border-radius:12px;background:#fff;color:#111;cursor:pointer}.frt-social button[aria-pressed=true]{color:#d62954;border-color:#d62954}.frt-social button:disabled{opacity:.5}.frt-social-card{padding:16px;margin:16px 0;border:1px solid #ddd;border-radius:16px;background:#fff;color:#111;overflow:hidden}.frt-social-card small{display:block;margin:6px 0 12px;color:#666}.frt-social-card img{display:block;width:100%;height:auto;border-radius:10px}.frt-social-card p{white-space:pre-wrap;overflow-wrap:anywhere}.frt-social-card textarea{box-sizing:border-box;width:100%;min-height:70px;font:inherit;padding:10px;border:1px solid #ccc;border-radius:10px}.frt-social-status{font-size:13px;color:#9b2534}`;
    document.head.append(style);
        root = el('section', undefined, 'frt-social');
    root.setAttribute('aria-label', '홈 게시물 피드');

    const nav = el('nav');
    nav.setAttribute('aria-label', '게시물 보기');

    const recommended = button('둘러보기', () => {
      scope = 'recommended';
      update();
    });

    const following = button('팔로잉', () => {
      scope = 'following';
      update();
    });

    // STEP 6-8-2-10-7-A-16
    // 홈피드 버튼 상태와 게시물 갱신 분리
    function update(reload = true) {
      recommended.setAttribute(
        'aria-pressed',
        String(scope === 'recommended')
      );

      following.setAttribute(
        'aria-pressed',
        String(scope === 'following')
      );

      // 필요한 경우에만 게시물 갱신
      if (reload) refresh();
    }

    nav.append(
      recommended,
      following
    );

    root.append(
      nav,
      el('div', undefined, 'frt-social-list')
    );

    anchor.replaceChildren(root);

    // 홈피드: 아래로 당겨 새로고침
    const pullScreen = document.getElementById('homeScreen');
    const pullHint = el('div', '', 'frt-feed-pull-hint');

    pullHint.setAttribute('role', 'status');
    pullHint.setAttribute('aria-live', 'polite');
    pullHint.style.cssText = `
      height: 0;
      overflow: hidden;
      display: flex;
      align-items: center;
      justify-content: center;
      box-sizing: border-box;
      color: #64748b;
      background: #f8fafc;
      font-size: 13px;
      pointer-events: none;
    `;

        const pullSpinnerStyle = el('style');
    pullSpinnerStyle.textContent = `
      .frt-feed-spinner {
        display: block;
        width: 20px;
        height: 20px;
        box-sizing: border-box;
        border: 2px solid #dce5e9;
        border-top-color: #087f8c;
        border-radius: 50%;
      }

      .frt-feed-spinner.is-refreshing {
        animation: frt-feed-spin 0.75s linear infinite;
      }

      @keyframes frt-feed-spin {
        to { transform: rotate(360deg); }
      }

      @media (prefers-reduced-motion: reduce) {
        .frt-feed-spinner.is-refreshing {
          animation: none;
        }
      }
    `;

    document.head.append(pullSpinnerStyle);

    const pullSpinner = el('span', undefined, 'frt-feed-spinner');
    pullSpinner.setAttribute('aria-hidden', 'true');

    pullHint.replaceChildren(pullSpinner);
    pullHint.style.background = 'transparent';
    root.prepend(pullHint);

    let pullStart = null;
    let pullDistance = 0;
    let pullLocked = false;
    let pullRefreshing = false;

    const pullThreshold = 80;

    function feedAtTop() {
      return (document.scrollingElement?.scrollTop || 0) <= 1;
    }

    function canPullFeed() {
      return (
        pullScreen &&
        !pullScreen.classList.contains('hidden') &&
        !document.body.classList.contains('frt-search-page-open') &&
        !pullRefreshing &&
        feedAtTop()
      );
    }

        function resetPull() {
      pullStart = null;
      pullDistance = 0;
      pullLocked = false;

      if (!pullRefreshing) {
        pullHint.style.height = '0px';
        pullHint.removeAttribute('aria-label');
        pullSpinner.classList.remove('is-refreshing');
        pullSpinner.style.transform = '';
      }
    }

    if (pullScreen) {
      pullScreen.addEventListener('touchstart', event => {
        resetPull();

        if (
          event.touches.length !== 1 ||
          !canPullFeed() ||
          event.target.closest(
            'button, a, input, textarea, select, [contenteditable]'
          )
        ) {
          return;
        }

        const touch = event.touches[0];

        pullStart = {
          x: touch.clientX,
          y: touch.clientY
        };
      }, { passive: true });

      pullScreen.addEventListener('touchmove', event => {
        if (!pullStart) return;

        if (event.touches.length !== 1 || !canPullFeed()) {
          resetPull();
          return;
        }

        const touch = event.touches[0];
        const dx = touch.clientX - pullStart.x;
        const dy = touch.clientY - pullStart.y;

        if (!pullLocked) {
          // 가로 이동은 기존 제스처에 맡긴다.
          if (Math.abs(dx) > 8 && Math.abs(dx) >= Math.abs(dy)) {
            resetPull();
            return;
          }

          if (dy < -8) {
            resetPull();
            return;
          }

          if (dy <= 0 || Math.abs(dx) >= dy) return;

          if (!event.cancelable) {
            resetPull();
            return;
          }

          // 브라우저 전체 새로고침 대신 피드 당김으로 처리
          event.preventDefault();

          if (dy < 8) return;

          pullLocked = true;
        } else {
          if (!event.cancelable) {
            resetPull();
            return;
          }

          event.preventDefault();
        }

        pullDistance = Math.max(0, dy);

        pullHint.style.height =
          Math.min(44, pullDistance * 0.5) + 'px';

        pullSpinner.style.transform =
          `rotate(${Math.min(pullDistance, 160) * 3}deg)`;
      }, { passive: false });

      pullScreen.addEventListener('touchend', async () => {
        const shouldRefresh =
          pullLocked &&
          pullDistance >= pullThreshold &&
          canPullFeed();

        resetPull();

        if (!shouldRefresh) return;

        pullRefreshing = true;
        pullHint.style.height = '44px';
        pullHint.setAttribute('aria-label', '새로고침 중');
        pullSpinner.style.transform = '';
        pullSpinner.classList.add('is-refreshing');

        try {
          await refresh();
        } finally {
          pullRefreshing = false;
          resetPull();
        }
      }, { passive: true });

      pullScreen.addEventListener(
        'touchcancel',
        resetPull,
        { passive: true }
      );
    }

    // STEP 6-8-2-10-7-A-16
    // 최초 실행 시 버튼 상태만 설정
    // 게시물 조회는 로그인 상태 확인 후 실행
    update(false);

    // Defer Supabase queries outside its auth callback.
    let feedAccountId;
    let pendingAuthFeed = null;

    client.auth.onAuthStateChange((event, session) => {
      const nextAccountId = session?.user?.id || null;

      // 동일 계정의 인증 기반 조회가 진행 중이면 중복 방지
      if (
        event === 'SIGNED_IN' &&
        nextAccountId &&
        nextAccountId === feedAccountId &&
        pendingAuthFeed === generation
      ) {
        return;
      }
      // STEP 6-8-2-9 동일 계정 홈피드 초기화 방지
      if (
        nextAccountId &&
        nextAccountId === feedAccountId &&
        (
          event === 'SIGNED_IN' ||
          event === 'TOKEN_REFRESHED'
        ) &&
        root.querySelector(
          '.frt-social-list .frt-social-card'
        )
      ) {
        return;
      }

      if (nextAccountId !== feedAccountId) {
        ++reactionAccountEpoch;

        // STEP 5-7-2-D 프로필 전용 저장소 계정 전환
        frtSwitchProfileThumbOwner(nextAccountId);

        // STEP 6-7-4 로그아웃 및 계정 변경 시 사진 주소 초기화
        frtCoverCache.clear();
        frtThumbCache.clear();
        avatarCache.clear();

        // STEP 5-7-3-C-3-1
        // 로그인 계정의 기기 저장 사진 사전 준비
        frtWarmOwnThumbs(nextAccountId);

        // STEP 3R 계정 변경 시 게시물 수정 화면 초기화
        window.frtResetExistingPost?.();

        // STEP 1-3 계정 변경 시 게시물 관리 메뉴 초기화
        const ownGrid =
          document.getElementById('profileRecentRuns');

        if (ownGrid) {
          clearPostMenu(ownGrid);
        }

        postReactionViews.clear();

        feedAccountId = nextAccountId;
        shownCounts.clear();
      }

      ++generation;

      root.querySelector(
        '.frt-social-list'
      ).replaceChildren();

      // STEP A-22-6-8-29-6
      // 인증 기반 홈피드 중복 조회 방지
      const scheduled = generation;
      pendingAuthFeed = scheduled;

      setTimeout(async () => {
        if (scheduled !== generation) return;

        const request = refresh();
        const started = generation;

        pendingAuthFeed = started;

        try {
          await request;
        } finally {
          if (pendingAuthFeed === started) {
            pendingAuthFeed = null;
          }
        }
      }, 0);
    });
    // STEP 6-8-2-10-7-A-5 실제 홈 화면 진입 시에만 갱신
    const screen = document.getElementById('homeScreen');

    if (screen) {
      let wasHidden = screen.classList.contains('hidden');

      new MutationObserver(() => {
        const hidden =
          screen.classList.contains('hidden');

        const enteredHome =
          wasHidden && !hidden;

        wasHidden = hidden;

        // 실제로 다른 화면에서 홈으로 진입한 경우만 갱신
        if (!enteredHome || busy) return;
                // STEP A-22-6-8-30-28
        // 동일 계정의 최근 둘러보기 피드 재사용
        if (
          scope === 'recommended' &&
          recentFeed?.token === generation &&
          recentFeed.id === feedAccountId &&
          performance.now() - recentFeed.at < 30000 &&
          root.querySelector(
            '.frt-social-list .frt-social-card'
          )
        ) {
          return;
        }

        busy = true;

        refresh().finally(() => {
          busy = false;
        });

      }).observe(screen, {
        attributes: true,
        attributeFilter: ['class']
      });
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount, { once: true });
  else mount();
})();
