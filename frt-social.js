/* FreeRunTrip: authenticated social feed, matching frt_social_* SQL. */
(() => {
  'use strict';
  const client = window.freeRunTripSupabase;
  if (!client) { console.error('Supabase must load before frt-social.js'); return; }
  const bucket = client.storage.from('frt-social-images');
  // STEP 6-5-1 다중 사진 경로 관리
  const frtProfileMedia = new WeakMap();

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
      msg.textContent = '사진을 불러오는 중이에요.';
      slide.replaceChildren(msg);
      try {
        const { data, error } = await bucket.createSignedUrl(paths[i], 3600);
        if (!active) return;
        if (error || !data?.signedUrl) throw new Error('사진 주소 조회 실패');
        const img = document.createElement('img');
        img.alt = '게시물 사진 ' + (i + 1);
        img.draggable = false;
        img.style.cssText = 'position:absolute;inset:0;display:block;width:100%;height:100%;object-fit:contain;background:#10151c;';
        await new Promise((resolve, reject) => {
          img.onload = resolve;
          img.onerror = reject;
          img.src = data.signedUrl;
        });
        if (active) slide.replaceChildren(img);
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
    track.addEventListener('lostpointercapture', () => { drag = null; });
    update();

    function cleanup() {
      if (!active) return;
      active = false;
      frtGalleryCleanup.delete(first);
      if (frame.parentElement) frame.replaceWith(first);
    }
    frtGalleryCleanup.set(first, cleanup);
    return cleanup;
  }


  let generation = 0;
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

    cards.forEach((card, index) => {
      // 프로필 사진이 아닌 게시물 사진을 관찰
     const image = card.querySelector('.frt-gallery') ||
        card.querySelector('img.frt-post-media');

      if (!image || seen.has(String(posts[index].id))) return;

      targets.set(image, posts[index].id);
      observer.observe(image);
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

  function accountIdentity(map, id) {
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

    // 계정명이 실제 화면에 나타날 때 사진을 조회한다.
    const observer = new IntersectionObserver(entries => {
      if (!entries.some(entry => entry.isIntersecting)) return;

      observer.disconnect();
      void loadAvatar(avatar, id);
    });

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

    // STEP 6-4-1 사진을 선택 순서대로 업로드
  async function frtUploadPostPhotos(entries, owner) {
    if (!Array.isArray(entries) || entries.length < 1 || entries.length > 7) {
      throw new Error('사진은 1~7장까지 게시할 수 있어요.');
    }

    const paths = [];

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

        const ext = mimeType === 'image/png' ? 'png' : 'jpg';
        const path = owner + '/' + crypto.randomUUID() + '.' + ext;

        checked(await bucket.upload(path, blob, {
          contentType: mimeType,
          upsert: false
        }));

        paths.push(path);
      }

      if ((await user()).id !== owner) {
        throw new Error('계정이 변경됐어요. 다시 게시해 주세요.');
      }

      return paths;

    } catch (error) {
      if (paths.length) {
        try {
          checked(await bucket.remove(paths));
        } catch (cleanupError) {
          console.warn('게시 전 사진 정리 실패', cleanupError);
        }
      }

      throw error;
    }
  }
    // STEP 5-2 기존 사진 경로 재사용 및 새 사진 업로드
  async function frtEditPhotoPaths(draft, originals, isCurrent) {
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

    const uploaded = await frtUploadPostPhotos(entries, owner);

    check();

    let index = 0;

    return paths.map(path => path ?? uploaded[index++]);
  }

    // STEP 5-1 기존 게시물 한 건만 수정
  async function frtUpdateExistingPost(draft, paths) {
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
          caption: caption.trim(),
          visibility,
          updated_at: new Date(nextTime).toISOString()
        })
        .eq('id', postId)
        .eq('user_id', owner)
        .eq('source_record_id', recordId)
        .eq('updated_at', updatedAt)
        .select('id,updated_at')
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
        .select('id')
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

    const paths = await frtEditPhotoPaths(
      draft,
      originals,
      isCurrent
    );

    const saved = await frtUpdateExistingPost(draft, paths);

    if (isCurrent()) {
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

    const paths = await frtUploadPostPhotos(entries, owner);

    const post = checked(
      await client.from('frt_social_posts')
        .upsert({
          user_id: owner,
          source_record_id: recordId,
          image_path: paths[0],
          extra_image_paths: paths.slice(1),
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
    const path = `${current.id}/${crypto.randomUUID()}.png`;
    checked(await bucket.upload(path, blob, { contentType: 'image/png', upsert: false }));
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
  async function syncPostReactions(postId) {
    const jobs = [];

    for (const view of postReactionViews) {
      if (!view.valid()) {
        postReactionViews.delete(view);
      } else if (
        view.node.isConnected &&
        String(view.postId) === String(postId)
      ) {
        jobs.push(view.refresh());
      }
    }

    await Promise.allSettled(jobs);
  }

  // 홈과 프로필에서 함께 사용하는 좋아요·댓글
  async function appendPostReactions(
    post,
    current,
    token,
    container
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

    const like = button('좋아요 불러오는 중', async () => {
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

    async function refreshReactions() {
      try {
        await Promise.all([
          loadLikes(),
          loadCount(),
          area.hidden
            ? Promise.resolve()
            : comments(post, panel, valid)
        ]);
      } catch (error) {
        if (valid()) status.textContent = message(error);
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

    await refreshReactions();

    return wrap;
  }
  async function comments(post, panel, token) {
    const isCurrent = () =>
      typeof token === 'function'
        ? token()
        : token === generation;

    panel.replaceChildren(el('p', '댓글을 불러오고 있어요.'));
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
          accountIdentity(authors, row.user_id),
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

  async function card(
    post,
    current,
    authors,
    token
  ) {
    const article = el('article', undefined, 'frt-social-card');
        const authorRow = el(
      'div',
      undefined,
      'frt-social-author-row'
    );

    authorRow.append(
      accountIdentity(authors, post.user_id)
    );

    const followStatus = el(
      'p',
      '',
      'frt-social-status'
    );
    followStatus.setAttribute('role', 'status');

    // 본인 게시물에는 팔로우 버튼을 표시하지 않는다.
    if (post.user_id !== current.id) {
      let following = false;

      const followBtn = button('확인 중', async () => {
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

      try {
        const rows = checked(
          await client
            .from('frt_social_follows')
            .select('following_id')
            .eq('follower_id', current.id)
            .eq('following_id', post.user_id)
        ) || [];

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
        followBtn.textContent = '확인 실패';
        followStatus.textContent = message(error);
      }
    }

    article.append(
      authorRow,
      el('small', new Date(post.created_at).toLocaleString()),
      followStatus
    );
    const signed = await bucket.createSignedUrl(post.image_path, 3600);
    if (signed.error) article.append(el('p', '사진을 불러오지 못했어요.'));
    else {
            const img = el('img');

      img.src = signed.data.signedUrl;
      img.alt = '공유한 러닝 기록';
      img.loading = 'lazy';
      img.classList.add('frt-post-media');

      article.append(img);

      // STEP 6-5-3 홈피드 다중 사진 슬라이드 적용
      frtMountGallery(img, post);
    }
    if (post.caption) article.append(el('p', post.caption));
    await appendPostReactions(post, current, token, article);
    return article;
  }

  async function refresh() {
    if (!root) return;

    stopFeedSeen();

    const token = ++generation;
    const selectedScope = scope;
    const list = root.querySelector('.frt-social-list');

    list.replaceChildren(
      el('p', '공유 게시물을 불러오고 있어요.')
    );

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
        .select('id,user_id,image_path,extra_image_paths,caption,created_at')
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

      let posts = checked(await query) || [];

      if (token !== generation) return;

            if (selectedScope === 'recommended') {
        posts = selectRecommendedPosts(
          posts,
          readFeedSeen(current.id)
        );
      }

      const authors = await names(
        posts.map(post => post.user_id)
      );

      if (token !== generation) return;

      const cards = await Promise.all(
        posts.map(post => card(post, current, authors, token))
      );

      if (token !== generation) return;

      list.replaceChildren(...cards);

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

    async function refreshCount() {
      const id = accountId;
      const version = ++countVersion;
      if (!id) return;

      try {
        const value = checked(
          await client.rpc('frt_social_follower_count', {
            target_user_id: id
          })
        );

        if (version !== countVersion || id !== accountId) return;
        count.textContent = String(value ?? 0);
        followersBtn.title = '팔로워 목록 보기';
      } catch (error) {
        if (version !== countVersion || id !== accountId) return;
        count.textContent = '—';
        followersBtn.title = '팔로워 수를 불러오지 못했어요.';
        console.error('팔로워 수 조회 실패:', error);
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
            accountIdentity(authors, row.user_id)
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
      void refreshCount();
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

  async function loadAvatar(node, owner) {
  const request = {};
  avatarRequests.set(node, request);
  paintAvatar(node, null);

  if (!owner) return;

  try {
    const files = checked(
      await avatarBucket.list(owner, {
        search: 'avatar.',
        limit: 10
      })
    ) || [];

    // 새 PNG 사진 우선, 없으면 기존 JPG 사진 사용
    const filename = files.some(file => file.name === 'avatar.png')
      ? 'avatar.png'
      : files.some(file => file.name === 'avatar.jpg')
        ? 'avatar.jpg'
        : null;

    if (!filename) return;

    const data = checked(
      await avatarBucket.createSignedUrl(
        owner + '/' + filename,
        3600
      )
    );

    if (
      avatarRequests.get(node) !== request ||
      !node.isConnected
    ) return;

    const url = new URL(data.signedUrl);
    url.searchParams.set('v', crypto.randomUUID());

    paintAvatar(node, url.href);
  } catch (error) {
    console.error('프로필 사진 조회 실패:', error);
  }
}

  async function prepareAvatar(file) {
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
    const scale = Math.min(1, 1024 / Math.max(width, height));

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

        const confirmed = await user();

        if (
          !isCurrent() ||
          confirmed.id !== selectedOwner
        ) return;

        // 이전 사진 조회가 늦게 끝나도 새 사진을 덮지 않는다.
        avatarRequests.set(avatar, {});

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

      // 인증 콜백 바깥에서 사진을 조회한다.
      setTimeout(() => {
        if (currentVersion === version) {
          void loadAvatar(avatar, owner);
        }
      }, 0);
    });

    new MutationObserver(() => {
      if (
        !screen.classList.contains('hidden') &&
        !screen.classList.contains('frt-viewing-public-profile') &&
        !uploading
      ) {
        void loadAvatar(avatar, owner);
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
            const data = checked(
              await bucket.createSignedUrl(
                post.image_path,
                3600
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

            img.src = data.signedUrl;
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

  window.frtCompleteOwnGrid = async function (
    grid, owner, epoch, localPosts
  ) {
    const revision = ++ownGridRevision;
    const screen = grid.closest('#profileFeedScreen');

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

    try {
      if ((await user()).id !== owner || !valid()) return;

      // 기존 게시물 중복 방지
      const known = new Map(
        localPosts.map(p => [
          String(p.id),
          Number(p.publishedAt || p.id) || 0
        ])
      );

      const additions = [];
      const serverIds = new Set();

      // 현재 계정의 서버 게시물을 50개씩 조회
      for (let offset = 0; valid(); offset += 50) {
        const rows = checked(
          await client
            .from('frt_social_posts')
            .select(
              'id,user_id,source_record_id,image_path,extra_image_paths,caption,created_at,updated_at'
            )
            .eq('user_id', owner)
            .order('created_at', { ascending: false })
            .order('id')
            .range(offset, offset + 49)
        ) || [];

        if (!valid()) return;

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
            batch.slice(i, i + 6).map(async post => {
              const card = el(
                'div',
                undefined,
                'feed-card recent-run-card'
              );

              try {
                const data = checked(
                  await bucket.createSignedUrl(
                    post.image_path,
                    3600
                  )
                );

                if (!valid()) return;

                if (!data?.signedUrl) {
                  throw new Error('이미지 주소 없음');
                }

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
                image.loading = 'lazy';
                image.src = data.signedUrl;

                card.append(image);

              } catch (error) {
                const key = String(post.source_record_id);

                if (localPosts.some(
                  item => String(item.id) === key
                )) {
                  serverIds.delete(key);
                  return;
                }

                card.append(
                  el('p', '게시물 사진을 불러오지 못했어요.')
                );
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

      // 계정이 변경됐거나 추가 게시물이 없으면 종료
      if (
        !valid() ||
        !additions.length ||
        (await user()).id !== owner ||
        !valid()
      ) {
        return;
      }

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

        return;
      }

      // 기존 게시물과 서버 게시물 합치기
      for (const card of grid.querySelectorAll(
        ':scope > .recent-run-card'
      )) {
        const id = card.querySelector(
          '[data-frt-source-record]'
        )?.dataset.frtSourceRecord;

        const key = decodeURIComponent(id || '');

        if (serverIds.has(key)) continue;

        additions.push({
          card,
          time: known.get(key) || 0
        });
      }

      // 최신 게시물 순서로 정렬
      additions.sort((a, b) => b.time - a.time);

      grid.replaceChildren(
        ...additions.map(item => item.card)
      );

    } catch (error) {
      if (valid()) {
        console.warn('내 게시물 추가 조회 실패', error);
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
          .select('id,user_id,source_record_id,image_path,extra_image_paths,caption')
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

  document.head.append(menuStyle);

  let postSheet = null;

  // 게시물 관리 메뉴 초기화
  function clearPostMenu(grid) {
    if (grid.id !== 'profileRecentRuns') return;

    postSheet?.close();

    grid.querySelectorAll('.frt-post-more')
      .forEach(node => node.remove());
  }

  // 본인 게시물에만 관리 버튼 추가
  function mountPostMenu(
    grid,
    card,
    post,
    owner,
    currentView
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

      // STEP 1에서는 선택 대상만 확인
      function select(label) {
        sheet.close();

        if (!allowed()) return;

        window.alert(
          label + ' 선택 (STEP 1)\n' +
          '게시물 ID: ' + post.id + '\n' +
          '기록 ID: ' + post.source_record_id + '\n' +
          '변경된 내용은 없습니다.'
        );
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
                'id,user_id,source_record_id,image_path,extra_image_paths,caption,visibility,updated_at'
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

          // STEP 2-4 기존 사진의 임시 열람 주소 생성
          const urls = await Promise.all(
            paths.map(async path => {
              const data = checked(
                await bucket.createSignedUrl(
                  path,
                  3600
                )
              );

              if (!data?.signedUrl) {
                throw new Error(
                  '사진 주소 확인 실패'
                );
              }

              return data.signedUrl;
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

            photos: paths.map((path, i) => ({
              path,
              url: urls[i]
            }))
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
        () => select('게시물 삭제')
      );

      remove.className = 'frt-remove';

      sheet.append(edit, remove, cancel);

      // 메뉴 바깥 영역을 누르면 닫기
      sheet.addEventListener('click', event => {
        if (event.target !== sheet) return;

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

          frtMountGallery(image, post);

          // STEP 1-2 본인 게시물 관리 버튼 연결
          mountPostMenu(
            grid,
            host.parentElement,
            post,
            current.id,
            currentView
          );

          await appendPostReactions(
            post,
            current,
            currentView,
            host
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
      active = null;

      clearPostMenu(saved.grid);
      frtRestoreProfilePhotos(saved.grid);

      saved.grid.classList.remove('frt-profile-expanded');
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

      refreshProfileCaptions(grid, true);
      void mountProfileReactions(grid);

      requestAnimationFrame(() => {
        if (
          active?.card === card &&
          card.isConnected
        ) {
          card.scrollIntoView({
            block: 'start',
            behavior: 'auto'
          });
        }
      });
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

    function update() {
      recommended.setAttribute(
        'aria-pressed',
        String(scope === 'recommended')
      );

      following.setAttribute(
        'aria-pressed',
        String(scope === 'following')
      );

      refresh();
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

    update();
    // Defer Supabase queries outside its auth callback.
        let feedAccountId;

    client.auth.onAuthStateChange((event, session) => {
      const nextAccountId = session?.user?.id || null;

      if (nextAccountId !== feedAccountId) {
        ++reactionAccountEpoch;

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

      // 인증 콜백이 끝난 뒤 게시물을 조회한다.
      setTimeout(refresh, 0);
    });
    const screen = document.getElementById('homeScreen');
    if (screen) new MutationObserver(() => {
      if (!screen.classList.contains('hidden') && !busy) {
        busy = true; refresh().finally(() => { busy = false; });
      }
    }).observe(screen, { attributes: true, attributeFilter: ['class'] });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount, { once: true });
  else mount();
})();
