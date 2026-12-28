const FREERUNTRIP_MAPBOX_ACCESS_TOKEN =
  [
    'pk.',
    'eyJ1IjoiZnJlZXJ1bnRyaXAiLCJhIjoiY21zbXN1MW52MG82ZjM0cHZuaDV1ZGduZSJ9',
    '.dVLnvYx-HQirD4OBzHBgHQ'
  ].join('');

const FREERUNTRIP_MAPBOX_STYLE_URL =
  'mapbox://styles/freeruntrip/cmsmtajtt000s01rf21vj5xbv';

function testFreeRunTripMapboxMap() {
  const testContainer =
    document.getElementById('mapboxMigrationTest');

  if (!testContainer) {
    console.error(
      'Mapbox 테스트 컨테이너를 찾지 못했습니다.'
    );
    return;
  }

  if (
    typeof mapboxgl === 'undefined'
  ) {
    console.error(
      'Mapbox GL JS가 로드되지 않았습니다.'
    );
    return;
  }

  mapboxgl.accessToken =
    FREERUNTRIP_MAPBOX_ACCESS_TOKEN;

  testContainer.style.display =
    'block';

  const migrationTestMap =
    new mapboxgl.Map({
      container: testContainer,
      style:
        FREERUNTRIP_MAPBOX_STYLE_URL,

      center: [
        126.9780,
        37.5665
      ],

      zoom: 13,

      pitch: 0,
      bearing: 0
    });

  migrationTestMap.on(
    'load',
    function () {
      console.log(
        'FreeRunTrip Mapbox 실제 앱 연결 테스트 성공'
      );
    }
  );

  migrationTestMap.on(
    'error',
    function (event) {
      console.error(
        'FreeRunTrip Mapbox 실제 앱 연결 테스트 실패:',
        event.error || event
      );
    }
  );

  window.freeRunTripMapboxMigrationTest =
    migrationTestMap;
}

let freeRunTripMapboxMainMap = null;

function initializeFreeRunTripMapboxMainMap() {
  if (freeRunTripMapboxMainMap) {
    return freeRunTripMapboxMainMap;
  }

  const mapboxMainContainer =
    document.getElementById('mapboxMainMap');

  if (!mapboxMainContainer) {
    console.error(
      'Mapbox 메인 지도 컨테이너를 찾지 못했습니다.'
    );

    return null;
  }

  mapboxgl.accessToken =
    FREERUNTRIP_MAPBOX_ACCESS_TOKEN;

  freeRunTripMapboxMainMap =
    new mapboxgl.Map({
      container: mapboxMainContainer,

      // STEP A-22-6-8-30-15
      // 홈피드 우선 로딩을 위한 빈 지도 스타일
      style: {
        version: 8,
        sources: {},
        layers: []
      },

      center: [
        126.9780,
        37.5665
      ],

      zoom: 13,

      pitch: 0,
      bearing: 0,

      attributionControl: true
    });



  freeRunTripMapboxMainMap?.on(
    'error',
    function (event) {
      console.error(
        'FreeRunTrip Mapbox 메인 지도 오류:',
        event.error || event
      );
    }
  );

  return freeRunTripMapboxMainMap;
}

// STEP 5-6-4-B 메인 지도 초기화 실패 시 앱 실행 유지
try {
  initializeFreeRunTripMapboxMainMap();

} catch (error) {
  freeRunTripMapboxMainMap = null;

  console.warn(
    '메인 지도 초기화 실패. 지도 없이 앱을 시작합니다.',
    error
  );
}

// STEP A-22-6-8-12
// 홈피드 최초 로딩 우선 처리

let frtMainStyleStarted = false;

const frtMainStyleTimer = setTimeout(
  frtStartMainStyle,
  2500
);

function frtStartMainStyle() {
  if (
    frtMainStyleStarted ||
    !freeRunTripMapboxMainMap
  ) {
    return;
  }

  const m = freeRunTripMapboxMainMap;

  // STEP A-22-6-8-15
  // 실제 지도 스타일 준비 후 경로 초기화
  m.once(
    'style.load',
    frtPrepareMainRoutes
  );

  try {
    // STEP A-22-6-8-21
    // 최초 지도 스타일 적용 시 차이 비교 생략
    m.setStyle(
      FREERUNTRIP_MAPBOX_STYLE_URL,
      { diff: false }
    );

    frtMainStyleStarted = true;

    clearTimeout(frtMainStyleTimer);

  } catch (error) {
    m.off(
      'style.load',
      frtPrepareMainRoutes
    );

    throw error;
  }
}
// STEP A-22-6-8-15
// 실제 지도 스타일 적용 후 경로 레이어 초기화

function frtPrepareMainRoutes() {
  const m = freeRunTripMapboxMainMap;

  // 지도 스타일이 완전히 준비될 때까지 대기
  if (!m.isStyleLoaded()) {
    m.once(
      'idle',
      frtPrepareMainRoutes
    );

    return;
  }


  // 일반 러닝 경로 초기화 및 기존 좌표 반영
  initializeMapboxRunningRouteLayer();
  updateMapboxRunningRoute();

  // 기존 지도 아이콘 유지
  syncRunTripCafeIcons(m);

  // RunTrip 예정 경로 초기화
  m.once('idle', function () {
    initializeMapboxRunTripPlannedRouteLayer();

    if (isRunTripFollowing) {
      updateRunTripFollowingPlannedRoute();

    } else if (
      Array.isArray(
        latestRunTripRouteSummary?.coordinates
      )
    ) {
      updateMapboxRunTripPlannedRoute(
        latestRunTripRouteSummary.coordinates
      );
    }

    // RunTrip 실제 이동 경로 초기화
    m.once('idle', function () {
      initializeMapboxRunTripActualRouteLayer();

      updateMapboxRunTripActualRoute();
    });
  });
}

const map = L.map('map', {
  zoomControl: false,
  preferCanvas: true
}).setView([37.5665, 126.9780], 13);

function createFreeRunTripTileLayer() {
  return L.tileLayer(
    'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
    {
      attribution: '&copy; OpenStreetMap contributors',
      className: 'freeruntrip-map-tile',
      maxZoom: 19
    }
  );
}

createFreeRunTripTileLayer().addTo(map);
const startBtn = document.getElementById('startBtn');
const pauseBtn = document.getElementById('pauseBtn');
const stopBtn = document.getElementById('stopBtn');
const timer = document.getElementById('timer');
const runningIdlePanel = document.getElementById(
  'runningIdlePanel'
);
const runningDashboard = document.getElementById(
  'runningDashboard'
);
const runningMapView = document.getElementById(
  'runningMapView'
);
const runningFollowStateBtn = document.getElementById(
  'runningFollowStateBtn'
);

let seconds = 0;
let timerInterval;
let isRunning = false;
let currentMarker;
let mapboxRunningCurrentMarker = null;
let routeCoordinates = [];
let routeSegments = [];
let activeRouteSegment = [];
let routeLine;
let routeLines = [];
let mapboxRunningRouteSourceReady = false;
let runningRouteNeedsNewSegment = false;

const MAPBOX_RUNNING_ROUTE_SOURCE_ID =
  'freeruntrip-running-route-source';

const MAPBOX_RUNNING_ROUTE_LAYER_ID =
  'freeruntrip-running-route-layer';
function initializeMapboxRunningRouteLayer() {
  if (!freeRunTripMapboxMainMap) {
    return;
  }

  if (!freeRunTripMapboxMainMap.isStyleLoaded()) {
    return;
  }

  if (
    !freeRunTripMapboxMainMap.getSource(
      MAPBOX_RUNNING_ROUTE_SOURCE_ID
    )
  ) {
    freeRunTripMapboxMainMap.addSource(
      MAPBOX_RUNNING_ROUTE_SOURCE_ID,
      {
        type: 'geojson',

        data: {
          type: 'Feature',
          properties: {},
          geometry: {
            type: 'MultiLineString',
            coordinates: []
          }
        }
      }
    );
  }

  if (
    !freeRunTripMapboxMainMap.getLayer(
      MAPBOX_RUNNING_ROUTE_LAYER_ID
    )
  ) {
    freeRunTripMapboxMainMap.addLayer({
      id: MAPBOX_RUNNING_ROUTE_LAYER_ID,

      type: 'line',

      source:
        MAPBOX_RUNNING_ROUTE_SOURCE_ID,

      layout: {
        'line-cap': 'round',
        'line-join': 'round'
      },

      paint: {
        'line-color': '#facc15',
        'line-width': 6,
        'line-opacity': 0.9
      }
    });
  }

  mapboxRunningRouteSourceReady = true;
}

function updateMapboxRunningRoute() {
  if (
    !freeRunTripMapboxMainMap ||
    !mapboxRunningRouteSourceReady
  ) {
    return;
  }

  const source =
    freeRunTripMapboxMainMap.getSource(
      MAPBOX_RUNNING_ROUTE_SOURCE_ID
    );

  if (!source) {
    return;
  }

  const mapboxSegments =
    routeSegments
      .filter(function (segment) {
        return (
          Array.isArray(segment) &&
          segment.length >= 2
        );
      })
      .map(function (segment) {
        return segment.map(
          function (point) {
            return [
              Number(point[1]),
              Number(point[0])
            ];
          }
        );
      });

  source.setData({
    type: 'Feature',
    properties: {},
    geometry: {
      type: 'MultiLineString',
      coordinates: mapboxSegments
    }
  });
}
function clearMapboxRunningRoute() {
  if (
    !freeRunTripMapboxMainMap ||
    !mapboxRunningRouteSourceReady
  ) {
    return;
  }

  const source =
    freeRunTripMapboxMainMap.getSource(
      MAPBOX_RUNNING_ROUTE_SOURCE_ID
    );

  if (!source) {
    return;
  }

  source.setData({
    type: 'Feature',
    properties: {},
    geometry: {
      type: 'MultiLineString',
      coordinates: []
    }
  });
}
function updateMapboxRunningCurrentMarker(latLng) {
  if (
    !freeRunTripMapboxMainMap ||
    !Array.isArray(latLng) ||
    latLng.length < 2
  ) {
    return;
  }

  const latitude =
    Number(latLng[0]);

  const longitude =
    Number(latLng[1]);

  if (
    !Number.isFinite(latitude) ||
    !Number.isFinite(longitude)
  ) {
    return;
  }

  const lngLat = [
    longitude,
    latitude
  ];

  if (!mapboxRunningCurrentMarker) {
    mapboxRunningCurrentMarker =
      new mapboxgl.Marker()
        .setLngLat(lngLat)
        .addTo(
          freeRunTripMapboxMainMap
        );

    return;
  }

  mapboxRunningCurrentMarker.setLngLat(
    lngLat
  );
}
function beginNewRouteSegment() {
  activeRouteSegment = [];
  routeSegments.push(activeRouteSegment);
  routeLine = null;
}

function appendRoutePointToActiveSegment(point) {
  if (
    runningRouteNeedsNewSegment ||
    !activeRouteSegment
  ) {
    beginNewRouteSegment();
    runningRouteNeedsNewSegment = false;
  }

  routeCoordinates.push(point);
  activeRouteSegment.push(point);

  if (!routeLine) {
    routeLine = L.polyline(activeRouteSegment, {
      color: '#facc15',
      weight: 6,
      opacity: 0.9,
      lineCap: 'round',
      lineJoin: 'round'
    }).addTo(map);

    routeLines.push(routeLine);
  } else {
    routeLine.setLatLngs(activeRouteSegment);
  }

  updateMapboxRunningRoute();
}
let paused = false;
let watchId;
let lastValidPosition = null;
let totalDistance = 0; // meters
let totalElevationGain = 0;
let totalElevationLoss = 0;
let lastValidAltitude = null;
let elevationReferenceAltitude = null;
let recentAltitudeSamples = [];
let currentSmoothedAltitude = null;
let splitStartAltitude = null;
let recentPositions = [];
let lastRunningGpsAccuracy = null;
let isRunningMapFollowing = true;

function updateRunningFollowState() {
  if (!runningFollowStateBtn) {
    return;
  }

  const label = paused
    ? '러닝 일시정지 중'
    : isRunningMapFollowing
      ? '현재 위치 따라가는 중'
      : '현재 위치로 이동하고 따라가기';

  runningFollowStateBtn.setAttribute('aria-label', label);
  runningFollowStateBtn.title = label;

  runningFollowStateBtn.setAttribute(
    'aria-pressed',
    String(isRunningMapFollowing && !paused)
  );

  runningFollowStateBtn.disabled = paused;

  runningFollowStateBtn.classList.toggle(
    'is-paused',
    paused
  );

  runningFollowStateBtn.classList.toggle(
    'is-off',
    !paused && !isRunningMapFollowing
  );
}

function getVisibleMapVerticalOffset(
  topOverlayElement,
  bottomOverlayElement,
  padding = 12
) {
  const mapElement = map.getContainer();
  const mapRect = mapElement.getBoundingClientRect();

  if (
    !Number.isFinite(mapRect.height) ||
    mapRect.height <= 0
  ) {
    return 0;
  }

  let visibleTop = mapRect.top;
  let visibleBottom = mapRect.bottom;

  if (
    topOverlayElement &&
    !topOverlayElement.classList.contains('hidden')
  ) {
    const topRect =
      topOverlayElement.getBoundingClientRect();

    if (
      topRect.bottom > mapRect.top &&
      topRect.top < mapRect.bottom
    ) {
      visibleTop = Math.min(
        mapRect.bottom,
        Math.max(
          mapRect.top,
          topRect.bottom + padding
        )
      );
    }
  }

  if (
    bottomOverlayElement &&
    !bottomOverlayElement.classList.contains('hidden')
  ) {
    const bottomRect =
      bottomOverlayElement.getBoundingClientRect();

    if (
      bottomRect.bottom > mapRect.top &&
      bottomRect.top < mapRect.bottom
    ) {
      visibleBottom = Math.max(
        mapRect.top,
        Math.min(
          mapRect.bottom,
          bottomRect.top - padding
        )
      );
    }
  }

  if (visibleBottom <= visibleTop) {
    return 0;
  }

  const fullMapCenterY =
    (mapRect.top + mapRect.bottom) / 2;

  const visibleMapCenterY =
    (visibleTop + visibleBottom) / 2;

  /*
    Leaflet panBy의 Y 오프셋은 마커가 화면에서 보이는 위치와
    반대 방향으로 움직인다.
    전체 지도 중심과 실제로 보이는 지도 영역 중심의 차이를
    계산해 정보 패널을 제외한 지도 영역 한가운데에 현재 위치를 둔다.
  */
  return Math.round(
    fullMapCenterY - visibleMapCenterY
  );
}

function getRunningMapVerticalOffset() {
  const actionButtons = document.querySelector(
    '#runningMapView .running-map-actions'
  );

  return getVisibleMapVerticalOffset(actionButtons, null, 12);
}

function centerRunningMapOnPosition(latLng, options = {}) {
  if (!Array.isArray(latLng) || latLng.length < 2) {
    return;
  }

  const targetZoom = Math.max(map.getZoom(), 17);

  map.setView(latLng, targetZoom, {
    animate: options.animate === true
  });

  requestAnimationFrame(function () {
    map.panBy(
      [0, getRunningMapVerticalOffset()],
      { animate: options.animate === true }
    );
  });
}
function centerMapboxRunningMapOnPosition(
  latLng,
  options = {}
) {
  if (
    !freeRunTripMapboxMainMap ||
    !Array.isArray(latLng) ||
    latLng.length < 2
  ) {
    return;
  }

  const latitude =
    Number(latLng[0]);

  const longitude =
    Number(latLng[1]);

  if (
    !Number.isFinite(latitude) ||
    !Number.isFinite(longitude)
  ) {
    return;
  }

  const targetZoom = Math.max(
    freeRunTripMapboxMainMap.getZoom(),
    17
  );

  const mapboxOptions = {
    center: [
      longitude,
      latitude
    ],

    zoom: targetZoom,

    duration:
      options.animate === true
        ? 500
        : 0
  };

  freeRunTripMapboxMainMap.easeTo(
    mapboxOptions
  );
}
// 실행 중 실제로 보이는 상단 배너를 반환
function getRunTripVisibleTopPanel() {
  const followingPanel = document.querySelector(
    '.runtrip-following'
  );

  if (!followingPanel) {
    return null;
  }

  const topPanel =
    followingPanel.dataset.topBanner === 'navigation'
      ? document.querySelector(
          '#runTripNavigationBannerRoot ' +
          '.runtrip-navigation-banner-stack'
        )
      : followingPanel.querySelector(
          '.runtrip-editor-card'
        );

  if (
    !topPanel ||
    topPanel.getClientRects().length === 0 ||
    window.getComputedStyle(topPanel).visibility === 'hidden'
  ) {
    return null;
  }

  return topPanel;
}

function getRunTripMapVerticalOffset() {
  return getVisibleMapVerticalOffset(
    getRunTripVisibleTopPanel(),
    null,
    12
  );
}

function centerRunTripMapOnPosition(
  latLng,
  options = {}
) {
  if (!Array.isArray(latLng) || latLng.length < 2) {
    return;
  }

  const targetZoom = 15;

  map.setView(
    latLng,
    targetZoom,
    {
      animate: options.animate === true
    }
  );

  requestAnimationFrame(function () {
    map.panBy(
      [0, getRunTripMapVerticalOffset()],
      { animate: options.animate === true }
    );
  });
}
function centerMapboxRunTripMapOnPosition(
  latLng,
  options = {}
) {
  if (
    !freeRunTripMapboxMainMap ||
    !Array.isArray(latLng) ||
    latLng.length < 2
  ) {
    return;
  }

  const latitude =
    Number(latLng[0]);

  const longitude =
    Number(latLng[1]);

  if (
    !Number.isFinite(latitude) ||
    !Number.isFinite(longitude)
  ) {
    return;
  }

  const mapboxContainer =
    freeRunTripMapboxMainMap.getContainer();

  const mapRect =
    mapboxContainer.getBoundingClientRect();

  const runTripExecutionPanel =
    getRunTripVisibleTopPanel();

  let visibleTop =
    mapRect.top;

  const visibleBottom =
    mapRect.bottom;

  if (
    runTripExecutionPanel &&
    !runTripExecutionPanel.classList.contains(
      'hidden'
    )
  ) {
    const panelRect =
      runTripExecutionPanel.getBoundingClientRect();

    if (
      panelRect.bottom > mapRect.top &&
      panelRect.top < mapRect.bottom
    ) {
      visibleTop = Math.min(
        mapRect.bottom,
        Math.max(
          mapRect.top,
          panelRect.bottom + 12
        )
      );
    }
  }

  const fullMapCenterY =
    (
      mapRect.top +
      mapRect.bottom
    ) / 2;

  const visibleMapCenterY =
    (
      visibleTop +
      visibleBottom
    ) / 2;

  const verticalOffset =
    Math.round(
      visibleMapCenterY -
      fullMapCenterY
    );

  /*
    RunTrip 실행 중 기본 Follow 줌은 15.2로 시작한다.
    사용자가 핀치 확대/축소하면 그 줌 레벨을 runTripFollowZoomLevel에
    저장하고, 이후 GPS 업데이트에서는 중심만 현재 위치로 이동하면서
    사용자가 선택한 줌을 그대로 유지한다.
  */
  const currentMapZoom =
    Number(
      freeRunTripMapboxMainMap.getZoom()
    );

  const targetZoom =
    Number.isFinite(
      Number(runTripFollowZoomLevel)
    )
      ? Number(runTripFollowZoomLevel)
      : Number.isFinite(currentMapZoom)
        ? currentMapZoom
        : 15.2;

  freeRunTripMapboxMainMap.easeTo({
  center: [
    longitude,
    latitude
  ],

  zoom:
    targetZoom,

  offset: [
    0,
    verticalOffset
  ],

  bearing:
    Number.isFinite(
      Number(options.bearing)
    )
      ? Number(options.bearing)
      : freeRunTripMapboxMainMap.getBearing(),

  duration:
    options.animate === true
      ? 500
      : 0
});
}
const SMOOTHING_COUNT = 3;
const DEFAULT_RUNNER_WEIGHT_KG = 70;

const distanceDisplay = document.getElementById('distance');
const paceDisplay = document.getElementById('pace');
const runningGpsStatus = document.getElementById(
  'runningGpsStatus'
);

const runningCalories = document.getElementById(
  'runningCalories'
);

const runningElevationGain = document.getElementById(
  'runningElevationGain'
);

const runningHeartRate = document.getElementById(
  'runningHeartRate'
);

const runningCadence = document.getElementById(
  'runningCadence'
);

const recordsList = document.getElementById('recordsList');
const recordsSection = document.getElementById('records');
const recordsTotalDistance = document.getElementById(
  'recordsTotalDistance'
);

const recordsTotalCount = document.getElementById(
  'recordsTotalCount'
);

const recordsAnalysisBtn = document.getElementById(
  'recordsAnalysisBtn'
);

const recordsListTitle = document.getElementById(
  'recordsListTitle'
);

const recordsFilteredCount = document.getElementById(
  'recordsFilteredCount'
);

const recordsFilterTabs = document.querySelectorAll(
  '.records-filter-tab'
);

let selectedRecordFilter = 'all';
const controlsSection = document.getElementById('controls');
const recordDetail = document.getElementById('recordDetail');
const backToRecordsBtn = document.getElementById('backToRecordsBtn');
const detailActivityType = document.getElementById(
  'detailActivityType'
);

const detailDate = document.getElementById(
  'detailDate'
);

const detailTimeRange = document.getElementById(
  'detailTimeRange'
);


const detailDistance = document.getElementById(
  'detailDistance'
);
const detailDuration = document.getElementById('detailDuration');
const detailCalories = document.getElementById(
  'detailCalories'
);

const detailAveragePace = document.getElementById(
  'detailAveragePace'
);
const detailElevationGain = document.getElementById(
  'detailElevationGain'
);
const detailHeartRate = document.getElementById(
  'detailHeartRate'
);
const detailCadence = document.getElementById(
  'detailCadence'
);
const detailRunTripInfo = document.getElementById(
  'detailRunTripInfo'
);

const detailRunTripOrigin = document.getElementById(
  'detailRunTripOrigin'
);

const detailRunTripDestination = document.getElementById(
  'detailRunTripDestination'
);

const detailRunTripWaypointsWrap = document.getElementById(
  'detailRunTripWaypointsWrap'
);

const detailRunTripWaypoints = document.getElementById(
  'detailRunTripWaypoints'
);

const detailNumericPace = document.getElementById('detailNumericPace');
const detailPaceTitle = document.getElementById('detailPaceTitle');
const detailPaceHint = document.getElementById('detailPaceHint');
const detailMapElement = document.getElementById('detailMap');
const mapboxDetailMapElement =
  document.getElementById(
    'mapboxDetailMap'
  );
const detailMemory = document.getElementById('detailMemory');
const detailMapSection = document.getElementById('detailMapSection');
const detailRunPhoto = document.getElementById('detailRunPhoto');
const detailRunMemoWrap = document.getElementById('detailRunMemoWrap');
const detailRunMemo = document.getElementById('detailRunMemo');
const detailTakePhotoBtn = document.getElementById(
  'detailTakePhotoBtn'
);
const detailCameraInput = document.getElementById(
  'detailCameraInput'
);
const detailSplits = document.getElementById('detailSplits');
const detailSplitsList = document.getElementById('detailSplitsList');
const paceMoodModal = document.getElementById('paceMoodModal');
const saveRunWithMoodBtn = document.getElementById('saveRunWithMoodBtn');
const backFromPaceMoodBtn = document.getElementById(
  'backFromPaceMoodBtn'
);
const runPhotoInput = document.getElementById('runPhotoInput');
const runPhotoFileName = document.getElementById('runPhotoFileName');
const runMemoInput = document.getElementById('runMemoInput');
const runMemoCount = document.getElementById('runMemoCount');
let pendingRunPhoto = '';
let pendingRunTripMoodContext = null;
let isPhotoProcessing = false;
let detailMap = null;
let detailRouteLines = [];
let mapboxDetailMap = null;
let mapboxDetailMarkers = [];
const MAPBOX_DETAIL_PLANNED_ROUTE_SOURCE_ID =
  'freeruntrip-detail-planned-route-source';

const MAPBOX_DETAIL_PLANNED_ROUTE_LAYER_ID =
  'freeruntrip-detail-planned-route-layer';

const MAPBOX_DETAIL_ACTUAL_ROUTE_SOURCE_ID =
  'freeruntrip-detail-actual-route-source';

const MAPBOX_DETAIL_ACTUAL_ROUTE_LAYER_ID =
  'freeruntrip-detail-actual-route-layer';
let detailStartMarker = null;
let detailFinishMarker = null;
let detailWaypointMarkers = [];
let detailDirectionMarkers = [];
let selectedDetailRecord = null;

/* RunTrip 사진 기록 V1
   - 이미지 원본/압축본은 IndexedDB에 저장
   - localStorage의 활동 기록에는 photoId 목록만 저장
   - 경유지 촬영 시 장소/거리/시간/GPS 문맥을 함께 보존
*/
const RUNTRIP_PHOTO_DB_NAME = 'FreeRunTripPhotosV1';
const RUNTRIP_PHOTO_STORE_NAME = 'photos';
let pendingRunTripPhotoContext = null;
let activeRunTripPhotoIds = [];

function openRunTripPhotoDatabase(
  owner = frtRecordsState.owner
) {
  return new Promise(function (resolve, reject) {
    if (!window.indexedDB) {
      reject(new Error('이 브라우저에서는 사진 저장소를 사용할 수 없습니다.'));
      return;
    }

    const request = indexedDB.open(
      RUNTRIP_PHOTO_DB_NAME + ':' + owner,
      1
    );

    request.onupgradeneeded = function () {
      const database = request.result;

      if (!database.objectStoreNames.contains(RUNTRIP_PHOTO_STORE_NAME)) {
        const store = database.createObjectStore(
          RUNTRIP_PHOTO_STORE_NAME,
          { keyPath: 'id' }
        );

        store.createIndex('recordId', 'recordId', { unique: false });
        store.createIndex('sessionId', 'sessionId', { unique: false });
        store.createIndex('capturedAt', 'capturedAt', { unique: false });
      }
    };

    request.onsuccess = function () {
      resolve(request.result);
    };

    request.onerror = function () {
      reject(request.error || new Error('사진 저장소를 열지 못했습니다.'));
    };
  });
}

async function saveRunTripPhotoToDatabase(photoEntry) {
  const database = await openRunTripPhotoDatabase();

  return new Promise(function (resolve, reject) {
    const transaction = database.transaction(
      RUNTRIP_PHOTO_STORE_NAME,
      'readwrite'
    );

    const store = transaction.objectStore(
      RUNTRIP_PHOTO_STORE_NAME
    );

    store.put(photoEntry);

    transaction.oncomplete = function () {
      database.close();
      resolve(photoEntry);
    };

    transaction.onerror = function () {
      const error = transaction.error;
      database.close();
      reject(error || new Error('사진을 저장하지 못했습니다.'));
    };
  });
}

async function updateRunTripPhotoRecordIds(photoIds, recordId) {
  if (!Array.isArray(photoIds) || photoIds.length === 0) {
    return;
  }

  const database = await openRunTripPhotoDatabase();

  await Promise.all(
    photoIds.map(function (photoId) {
      return new Promise(function (resolve, reject) {
        const transaction = database.transaction(
          RUNTRIP_PHOTO_STORE_NAME,
          'readwrite'
        );

        const store = transaction.objectStore(
          RUNTRIP_PHOTO_STORE_NAME
        );

        const request = store.get(photoId);

        request.onsuccess = function () {
          const entry = request.result;

          if (!entry) {
            resolve();
            return;
          }

          entry.recordId = Number(recordId);
          store.put(entry);
        };

        transaction.oncomplete = resolve;
        transaction.onerror = function () {
          reject(transaction.error);
        };
      });
    })
  );

  database.close();
}

async function getRunTripPhotosByIds(
  photoIds,
  owner = frtRecordsState.owner
) {
  if (!Array.isArray(photoIds) || photoIds.length === 0) {
    return [];
  }

  const database = await openRunTripPhotoDatabase(
  owner
  );

  const photos = await Promise.all(
    photoIds.map(function (photoId) {
      return new Promise(function (resolve) {
        const transaction = database.transaction(
          RUNTRIP_PHOTO_STORE_NAME,
          'readonly'
        );

        const request = transaction
          .objectStore(RUNTRIP_PHOTO_STORE_NAME)
          .get(photoId);

        request.onsuccess = function () {
          resolve(request.result || null);
        };

        request.onerror = function () {
          resolve(null);
        };
      });
    })
  );

  database.close();

  return photos.filter(Boolean);
}

function getRunTripPhotoContextFromNotice() {
  if (!activeRunTripCheckpointNotice) {
    return null;
  }

  const notice = activeRunTripCheckpointNotice;
  const currentPosition = runTripLastValidPosition;

  return {
    source: notice.type === 'waypoint' ? 'checkpoint' : 'destination',
    checkpointNumber:
      notice.type === 'waypoint'
        ? Number(notice.number) || null
        : null,
    placeName: notice.placeName || '',
    elapsedSeconds: Math.max(0, Number(runTripElapsedSeconds) || 0),
    distanceMeters: Math.max(0, Number(runTripActualDistanceMeters) || 0),
    latitude:
      currentPosition && Number.isFinite(Number(currentPosition.latitude))
        ? Number(currentPosition.latitude)
        : null,
    longitude:
      currentPosition && Number.isFinite(Number(currentPosition.longitude))
        ? Number(currentPosition.longitude)
        : null,
    accuracy:
      currentPosition && Number.isFinite(Number(currentPosition.accuracy))
        ? Number(currentPosition.accuracy)
        : null,
    capturedAt: new Date().toISOString(),
    sessionId:
      runTripStartTime instanceof Date
        ? runTripStartTime.toISOString()
        : null
  };
}

let frtMomentVersion = 0;

async function renderRunTripMomentPhotos(record) {
  const version = ++frtMomentVersion;
  if (!detailMemory || !record) {
    return;
  }

  const oldMoments = detailMemory.querySelector('.runtrip-moments');
  if (oldMoments) {
    oldMoments.remove();
  }

  const photoIds = Array.isArray(record.photoIds)
    ? record.photoIds
    : [];

  if (photoIds.length === 0) {
    return;
  }

  try {
    const photos = await getRunTripPhotosByIds(photoIds);

    if (
      version !== frtMomentVersion ||
      photos.length === 0
    ) {
      return;
    }

    detailMemory.classList.remove('hidden');

    const moments = document.createElement('section');
    moments.className = 'runtrip-moments';

    moments.innerHTML = `
      <div class="runtrip-moments-header">
        <div>
          <span>RUNTRIP MOMENTS</span>
          <small>여정 속 순간</small>
        </div>
        <strong>${photos.length}장의 기록</strong>
      </div>

      <div class="runtrip-moments-list">
        ${photos.map(function (photo) {
          const checkpointLabel =
            photo.source === 'checkpoint'
              ? `${getRunTripWaypointOrdinal(photo.checkpointNumber)} 경유지`
              : photo.source === 'destination'
                ? '도착지'
                : '활동 기록';

          const placeName =
            String(photo.placeName || '').trim();

          return `
            <article class="runtrip-moment-card">
              <img
                src="${photo.dataUrl}"
                alt="${escapePlaceSearchText(checkpointLabel)} 사진"
              />

              <div class="runtrip-moment-copy">
                <strong>${escapePlaceSearchText(checkpointLabel)}</strong>
                ${
                  placeName
                    ? `<span>${escapePlaceSearchText(placeName)}</span>`
                    : ''
                }
                <small>
                  ${(Math.max(0, Number(photo.distanceMeters) || 0) / 1000).toFixed(2)} km
                  · ${formatRunTripTimer(photo.elapsedSeconds || 0)}
                </small>
              </div>
            </article>
          `;
        }).join('')}
      </div>
    `;

    detailMemory.appendChild(moments);
  } catch (error) {
    console.error('RunTrip 사진 불러오기 실패:', error);
  }
}
/* 일반 러닝 GPS 안정화 기준
   - 실외 러닝에서 정확도가 낮은 좌표는 거리·경로에서 제외
   - GPS 흔들림과 순간 이동을 실제 거리로 더하지 않음
*/
const MAX_ACCURACY = 50; // meters
const MIN_DISTANCE = 7; // meters
const MAX_RUNNING_SPEED_METERS_PER_SECOND = 8.0;
const GPS_ACCURACY_DISTANCE_RATIO = 0.24;
const GPS_MIN_SAMPLE_INTERVAL_MS = 700;
/*
  2026-08-06 Nike Run 야외 비교에서 약 1% 크게 측정되는
  일관된 경향이 확인되어, 허용된 각 GPS 구간에 보정값을 적용한다.
  경로 좌표 자체는 그대로 보존하고 누적 거리와 스플릿에만 반영한다.
*/
const GPS_DISTANCE_CALIBRATION_FACTOR = 0.99;

function getCalibratedGpsDistance(distanceMeters) {
  const safeDistance = Math.max(
    0,
    Number(distanceMeters) || 0
  );

  return safeDistance * GPS_DISTANCE_CALIBRATION_FACTOR;
}
const GPS_DIAGNOSTIC_LOG_LIMIT = 5000;
const MAX_ALTITUDE_ACCURACY = 30; // meters
const ELEVATION_SMOOTHING_COUNT = 5;
const ELEVATION_CHANGE_THRESHOLD_METERS = 2.5;
let runningGpsDiagnosticLog = [];
let runTripGpsDiagnosticLog = [];
/*
  계정별 기록 저장 상태.
  기존 공통 runRecords 데이터는 그대로 보존한다.
*/
const frtRecordsState = {
  owner: null,
  ready: false,
  epoch: 0,
  flight: null,
  timer: null,
  status: '계정을 확인하고 있어요.',
  failed: false
};

// STEP 6-5-31-1 운동 기록 전용 IndexedDB
function frtRecordDB(owner, snapshot, createOnly = false) {
  return new Promise((resolve, reject) => {
    if (
      typeof owner !== 'string' ||
      !owner ||
      owner === 'guest'
    ) {
      reject(new Error('로그인 계정을 확인해 주세요.'));
      return;
    }

    const write = snapshot !== undefined;

    const open = indexedDB.open(
      'frtAccountRecordsDB',
      1
    );

    let blocked = false;

    open.onupgradeneeded = () => {
      open.result.createObjectStore('accounts');
    };

    open.onblocked = () => {
      blocked = true;

      reject(
        new Error(
          '다른 탭에서 기록 저장소를 사용 중이에요.'
        )
      );
    };

    open.onerror = () => reject(open.error);

    open.onsuccess = () => {
      const db = open.result;

      if (blocked) {
        db.close();
        return;
      }

      try {
        const tx = db.transaction(
          'accounts',
          write ? 'readwrite' : 'readonly'
        );

        const store = tx.objectStore('accounts');

                // STEP 6-5-31-6-2 같은 트랜잭션에서 조회 후 변경
        if (typeof snapshot === 'function') {
          const read = store.get(owner);
          let failure;

          tx.oncomplete = () => resolve(true);

          tx.onabort = () => reject(
            failure ||
            tx.error ||
            new Error('기록 변경이 취소됐어요.')
          );

          read.onsuccess = () => {
            try {
              const cache = read.result;

              if (
                !Array.isArray(cache?.records) ||
                !cache.pending ||
                typeof cache.pending !== 'object' ||
                Array.isArray(cache.pending)
              ) {
                throw new Error(
                  '계정 기록을 확인하지 못했어요.'
                );
              }

              if (snapshot(cache) !== undefined) {
                throw new Error(
                  '기록 변경 함수는 동기식이어야 해요.'
                );
              }

              store.put(cache, owner);

            } catch (error) {
              failure = error;
              tx.abort();
            }
          };

          return;
        }
        const request = write
          ? (
              createOnly
                ? store.add(snapshot, owner)
                : store.put(snapshot, owner)
            )
          : store.get(owner);

        tx.oncomplete = () => {
          resolve(write ? true : request.result);
        };

        tx.onabort = () => {
          reject(
            tx.error ||
            new Error('기록 저장소 처리 중단')
          );
        };

      } catch (error) {
        reject(error);

      } finally {
        db.close();
      }
    };
  });
}
// STEP 6-5-31-2 기존 기록 IndexedDB 이전
async function frtLoadAccountCache(owner) {
  // 게스트는 기존 저장 방식 유지
  if (owner === 'guest') {
    return frtReadRecordsCache(owner);
  }

  let cache = await frtRecordDB(owner);

  // IndexedDB에 계정 기록이 없는 경우 최초 복사
  if (cache === undefined) {
    const original = frtReadRecordsCache(owner);

    try {
      await frtRecordDB(owner, original, true);

    } catch (error) {
      // 다른 탭에서 먼저 복사했다면 기존 데이터 유지
      if (error?.name !== 'ConstraintError') {
        throw error;
      }
    }

    // 저장된 기록을 다시 조회
    cache = await frtRecordDB(owner);
  }

  // 기록 및 동기화 대기 목록 구조 확인
  if (
    !Array.isArray(cache?.records) ||
    !cache.pending ||
    typeof cache.pending !== 'object' ||
    Array.isArray(cache.pending)
  ) {
    throw new Error(
      '계정 기록 저장 형식을 확인하지 못했어요.'
    );
  }

  return cache;
}
function frtRecordsKey(
  owner = frtRecordsState.owner
) {
  return 'frtAccountRecordsV1:' + owner;
}

function frtReadRecordsCache(
  owner = frtRecordsState.owner
) {
  const raw = localStorage.getItem(
    frtRecordsKey(owner)
  );

  if (!raw) {
    return {
      records: [],
      pending: {}
    };
  }

  const cache = JSON.parse(raw);

    if (
    !Array.isArray(cache?.records) ||
    !cache.pending ||
    typeof cache.pending !== 'object' ||
    Array.isArray(cache.pending)
  ) {
    throw new Error(
      '기록 저장 데이터를 읽지 못했습니다.'
    );
  }

  return cache;
}

/*
  로그인 계정을 확인하기 전에는
  이전 공통 기록을 화면에 표시하지 않는다.
*/
let runRecords = [];
function persistRunRecordsSafely(records) {
  const result =
    persistLocalRunRecordsSafely(records);

  if (result.success) {
    frtScheduleRecordsSync();
  }

  return result;
}

// STEP 6-5-31-6-3 최신 기록에 변경 사항을 적용해 저장
async function frtSaveRecordChange(owner, epoch, change) {
  const isCurrent = () =>
    frtRecordsState.ready &&
    frtRecordsState.owner === owner &&
    frtRecordsState.epoch === epoch;

  try {
    if (!isCurrent()) {
      throw new Error('저장할 계정이 변경됐어요.');
    }

    const apply = records => {
      const next = change(
        JSON.parse(JSON.stringify(records))
      );

      if (!Array.isArray(next)) {
        throw new Error(
          '저장할 기록 목록이 올바르지 않아요.'
        );
      }

      return next;
    };

    // 기존 저장 방식 및 게스트 계정 유지
    if (!FRT_USE_RECORD_DB || owner === 'guest') {
      return {
        ...persistRunRecordsSafely(apply(runRecords)),
        current: true
      };
    }

    // IndexedDB의 최신 기록을 기준으로 변경
    let saved;

    await frtRecordDB(owner, cache => {
      if (!isCurrent()) {
        throw new Error('저장할 계정이 변경됐어요.');
      }

      saved = apply(cache.records);

      frtApplyRecordChanges(cache, saved);
    });

    // 저장 완료 후 현재 계정인 경우에만 서버 동기화
    const current = isCurrent();

    if (current) {
      frtScheduleRecordsSync();
    }

    return {
      success: true,
      current,
      records: current ? saved : null,
      compacted: false
    };

  } catch (error) {
    return {
      success: false,
      error
    };
  }
}
function frtScheduleRecordsSync(delay = 400, resume = false) {
  const state = frtRecordsState;

  if (!state.ready) return;

  if (state.owner === 'guest') {
    frtSetRecordsStatus(
      '게스트 기록은 이 브라우저에만 저장돼요.'
    );
    return;
  }

  // 이미 예약된 동기화가 있으면 화면 복귀 요청 통합
  if (resume && state.timer != null) return;

  // 동기화 진행 중에는 추가 요청의 종류만 기록
  if (state.flight) {
    if (!resume) {
      state.flight.again = true;
    } else {
      state.flight.resumed = true;
    }
    return;
  }

  // STEP 5-7-7-7-6-11-C-1
  // 화면 복귀 시 최근 정상 동기화 결과 15초 유지
  if (
    resume &&
    !state.failed &&
    Number.isFinite(state.lastCleanSyncAt)
  ) {
    const elapsed =
      performance.now() - state.lastCleanSyncAt;

    delay = Math.max(
      delay,
      15000 - elapsed
    );
  }

  clearTimeout(state.timer);

  const epoch = state.epoch;

  state.timer = setTimeout(() => {
    if (epoch !== state.epoch) return;

    state.timer = null;

    // STEP 5-7-7-7-6-11-C-2
    // 화면 복귀 요청만 백그라운드 조회 방지
    if (
      resume &&
      document.visibilityState !== 'visible'
    ) return;

    void frtSyncAccountRecords();
  }, delay);
}

async function frtStoreRemotePhotos(
  entries,
  owner
) {
  if (!entries.length) return;

  const database =
    await openRunTripPhotoDatabase(owner);

  try {
    await new Promise(function (
      resolve,
      reject
    ) {
      const transaction =
        database.transaction(
          RUNTRIP_PHOTO_STORE_NAME,
          'readwrite'
        );

      const store =
        transaction.objectStore(
          RUNTRIP_PHOTO_STORE_NAME
        );

      for (const entry of entries) {
        store.put(entry);
      }

      transaction.oncomplete = resolve;

      transaction.onerror = function () {
        reject(transaction.error);
      };

      transaction.onabort = function () {
        reject(
          transaction.error ||
          new Error(
            '사진 저장이 중단됐어요.'
          )
        );
      };
    });
  } finally {
    database.close();
  }
}

async function frtSyncAccountRecords() {
  const state = frtRecordsState;

  if (
    !state.ready ||
    state.owner === 'guest'
  ) {
    return;
  }

  if (state.flight) {
    frtScheduleRecordsSync(1000);
    return;
  }

  const owner = state.owner;
  const epoch = state.epoch;

  const isCurrentAccount = function () {
    return (
      state.owner === owner &&
      state.epoch === epoch
    );
  };

  const client =
    window.freeRunTripSupabase;

  const flight = {
    started: Date.now()
  };

  state.flight = flight;

  // STEP 6-5-26 동기화 오류 진단
  let syncStep = '로그인 확인';

  frtSetRecordsStatus(
    '기록을 동기화하고 있어요.'
  );

  try {
    const {
      data: auth,
      error: authError
    } = await client.auth.getSession();

    if (authError) throw authError;

    if (
      !isCurrentAccount() ||
      auth.session?.user?.id !== owner
    ) {
      return;
    }

    syncStep = '기기 기록 읽기';
        // STEP 6-5-31-7 동기화 저장소 선택
    const snapshot = FRT_USE_RECORD_DB
      ? await frtLoadAccountCache(owner)
      : frtReadRecordsCache(owner);

    if (!isCurrentAccount() || !state.ready) {
      return;
    }

    // 최신 기록을 읽고 같은 트랜잭션에서 변경
    const updateCache = async change => {
      const apply = cache => {
        if (!isCurrentAccount() || !state.ready) {
          throw new Error(
            '동기화 계정이 변경됐어요.'
          );
        }

        change(cache);
      };

      if (FRT_USE_RECORD_DB) {
        await frtRecordDB(owner, apply);

      } else {
        const cache = frtReadRecordsCache(owner);

        apply(cache);

        localStorage.setItem(
          frtRecordsKey(owner),
          JSON.stringify(cache)
        );
      }
    };

    /*
      이 기기에서 변경한 기록부터 전송한다.
      성공한 항목만 동기화 대기 목록에서 제거한다.
    */
    // STEP 5-7-7-7-6-3
    // 이번 동기화에서 업로드에 성공한 기록의 서버 수정 시각
    const uploadedVersions = new Map();

    // STEP 5-7-7-7-6-4-F-4-A
    // 이번 동기화에서 충돌한 기록 관리
    const conflicts = new Set();

    // STEP 5-7-7-7-6-4-F-4-B
    // 서버 저장 완료 여부 확인
    const confirmed = new Map();

    // 속성 순서가 달라도 동일한 편집 설정인지 비교
    const settingsKey = value => JSON.stringify(
      value,
      (_, item) => {
        if (
          !item ||
          typeof item !== 'object' ||
          Array.isArray(item)
        ) {
          return item;
        }

        return Object.fromEntries(
          Object.keys(item)
            .sort()
            .map(key => [key, item[key]])
        );
      }
    );

    for (
      const [id, change] of
      Object.entries(snapshot.pending)
    ) {
      if (!isCurrentAccount()) return;

      let response;

      if (change.action === 'delete') {
        syncStep = '서버 삭제 반영';
        response = await client
          .from('frt_activity_records')
          .delete()
          .eq('user_id', owner)
          .eq('record_id', id);
      } else if ('photoSettingsBase' in change) {
        // STEP 5-7-7-7-6-4-F-3
        syncStep = '편집 설정 부분 저장';

        const record = snapshot.records.find(
          item => String(item.id) === id
        );

        const settings = record?.publishedPhotoSettings;
        const base = change.photoSettingsBase;

        // 전송할 편집 설정 및 서버 버전 확인
        if (
          change.action !== 'upsert' ||
          !change.token ||
          settings?.version !== 1 ||
          typeof base !== 'string' ||
          !Number.isFinite(Date.parse(base))
        ) {
          throw new Error(
            '편집 설정 전송 정보가 올바르지 않아요.'
          );
        }

        // 기존 촬영 사진을 제외하고 편집 설정만 전송
        response = await client.rpc(
          'frt_update_photo_settings_v1',
          {
            p_record_id: id,
            p_expected_updated_at: base,
            p_settings: settings
          }
        );

        // 전송 도중 계정 변경 확인
        if (!isCurrentAccount() || !state.ready) return;

        // 서버 버전 충돌 시 해당 기록만 보류
        if (
          response.error?.message ===
          'FRT_RECORD_VERSION_CONFLICT'
        ) {
          conflicts.add(id);

          // 서버에 이미 저장된 편집 설정 확인
          try {
            const { data, error } = await client
              .from('frt_activity_records')
              .select(
                'record_id,updated_at,settings:data->publishedPhotoSettings'
              )
              .eq('user_id', owner)
              .eq('record_id', id)
              .maybeSingle();

            if (!isCurrentAccount() || !state.ready) {
              return;
            }

            // 서버와 기기의 편집 설정이 동일한 경우
            if (
              !error &&
              data?.record_id === id &&
              data.updated_at &&
              data.updated_at !== base &&
              settingsKey(data.settings) ===
                settingsKey(settings)
            ) {
              confirmed.set(id, data.updated_at);
            }

          } catch {
            // 조회 실패 시 기존 전송 대기 상태 유지
            if (!isCurrentAccount() || !state.ready) {
              return;
            }
          }

          continue;
        }

        if (response.error) throw response.error;

        // 서버 저장 결과 확인
        const rows = response.data;
        const stamp = rows?.[0]?.updated_at;

        if (
          !Array.isArray(rows) ||
          rows.length !== 1 ||
          rows[0]?.record_id !== id ||
          typeof stamp !== 'string' ||
          !Number.isFinite(Date.parse(stamp)) ||
          stamp === base
        ) {
          throw new Error(
            '편집 설정 저장 결과를 확인하지 못했어요.'
          );
        }

      } else {
        syncStep = '전송할 기록 확인';
        const record =
          snapshot.records.find(
            function (item) {
              return String(item.id) === id;
            }
          );

        if (!record) {
          throw new Error(
            '업로드할 기록을 찾지 못했어요.'
          );
        }

        const photoIds = [
          ...new Set([
            ...(record.photoIds || []),
            ...(record.publishedContentPhotoId
              ? [record.publishedContentPhotoId]
              : [])
          ])
        ];

        syncStep = '기기 사진 읽기';
        const photos =
          await getRunTripPhotosByIds(
            photoIds,
            owner
          );

        if (photos.length !== photoIds.length) {
          throw new Error(
            '기록 사진을 읽지 못했어요.'
          );
        }

        if (!isCurrentAccount()) return;

        syncStep = '기록 업로드';
        response = await client
          .from('frt_activity_records')
          .upsert(
            {
              user_id: owner,
              record_id: id,

              data: {
                ...record,
                _frtPhotoEntries: photos
              },

              updated_at:
                new Date().toISOString()
            },
            {
              onConflict:
                'user_id,record_id'
            }
          )
          // STEP 5-7-7-7-6-3
          // 사진 본문을 제외하고 저장 결과만 반환
          .select('record_id,updated_at');
      }

      if (response.error) {
        throw response.error;
      }

      if (!isCurrentAccount()) return;

      syncStep = '전송 결과 저장';

      // STEP 6-5-31-7 전송 완료 기록 처리
      await updateCache(cache => {

        // STEP 5-7-7-7-6-4-F-3 연속 수정 보호
        const pending = cache.pending[id];

        if (change.photoSettingsBase && pending) {
          const stamp = response.data[0].updated_at;

          // 현재 편집 설정 저장 완료
          if (pending.token === change.token) {
            const versions = new Map(
              cache.frtVersionsV1 || []
            );

            versions.set(id, stamp);
            cache.frtVersionsV1 = [...versions];

          } else if (
            pending.action === 'upsert' &&
            pending.photoSettingsBase ===
              change.photoSettingsBase
          ) {
            // 전송 도중 다시 편집한 설정의 서버 버전 갱신
            pending.photoSettingsBase = stamp;
          }
        }
        if (
          cache.pending[id]?.token ===
          change.token
        ) {
          delete cache.pending[id];

          // STEP 5-7-7-7-6-3
          // 서버가 확인한 업로드 결과만 보관
          const rows = response.data;

          if (
            change.action !== 'delete' &&
            Array.isArray(rows) &&
            rows.length === 1 &&
            String(rows[0]?.record_id) === id &&
            rows[0]?.updated_at
          ) {
            uploadedVersions.set(
              id,
              rows[0].updated_at
            );
          }
        }
      });

      if (!isCurrentAccount() || !state.ready) {
        return;
      }
    }

    // STEP 1. 계정별 기록 ID와 수정 시각을 먼저 비교한다.
    const active = () => isCurrentAccount() && state.ready;
    const previous = new Map(
      snapshot.records.map(record => [String(record.id), record])
    );
    const versions = new Map(snapshot.frtVersionsV1 || []);
    const server = new Map();
    const retry = () => {
      if (active()) frtScheduleRecordsSync(1000);
    };

    syncStep = '서버 기록 목록 확인';
    let total;
    let cursor;
    do {
      let query = client
        .from('frt_activity_records')
        .select('record_id,updated_at', { count: 'exact' })
        .eq('user_id', owner)
        .order('record_id', { ascending: true })
        .limit(500);

      if (cursor !== undefined) query = query.gt('record_id', cursor);
      const { data, count, error } = await query;
      if (error) throw error;
      if (!active()) return;
      if (!Array.isArray(data) || !Number.isInteger(count) ||
          count < data.length || (count > 0 && !data.length)) {
        throw new Error('기록 목록을 끝까지 확인하지 못했어요.');
      }
      if (total === undefined) total = count;
      if (server.size + count !== total) {
        throw new Error('조회 중 서버 기록 수가 바뀌었어요.');
      }
      for (const row of data) {
        const id = row.record_id;
        if (typeof id !== 'string' || !id || server.has(id)) {
          throw new Error('기록 ID를 확인하지 못했어요.');
        }
        server.set(id, row.updated_at);
        cursor = id;
      }
    } while (server.size < total);

    // 사진 DB가 따로 비워진 경우도 복구한다. 사진 본문은 읽지 않는다.
    const photoIdsFor = record => [
      ...(record.photoIds || []),
      ...(record.publishedContentPhotoId ? [record.publishedContentPhotoId] : [])
    ];
    let photoKeys = new Set();
    if (versions.size && snapshot.records.some(r => photoIdsFor(r).length)) {
      syncStep = '기기 사진 목록 확인';
      const db = await openRunTripPhotoDatabase(owner);
      try {
        photoKeys = new Set(await new Promise((resolve, reject) => {
          const tx = db.transaction(RUNTRIP_PHOTO_STORE_NAME, 'readonly');
          const req = tx.objectStore(RUNTRIP_PHOTO_STORE_NAME).getAllKeys();
          tx.oncomplete = () => resolve(req.result);
          tx.onabort = () => reject(tx.error || new Error('사진 목록 조회 실패'));
        }));
      } finally {
        db.close();
      }
    }
    if (!active()) return;

    // STEP 5-7-7-7-6-3
    // 방금 업로드한 기록의 불필요한 재다운로드 방지
    const merged = new Map();
    const needed = [];

    for (const [id, stamp] of server) {

      // 실제 충돌은 보류하고 저장 확인된 기록만 복구
      if (
        conflicts.has(id) &&
        (!stamp || confirmed.get(id) !== stamp)
      ) {
        continue;
      }

      const record = previous.get(id);

      // 이번에 업로드한 기록은 서버가 반환한 수정 시각 사용
      // 기존 기록은 마지막 동기화 시각 사용
      const localStamp = snapshot.pending[id]
        ? uploadedVersions.get(id)
        : versions.get(id);

      if (
        record &&
        stamp &&
        localStamp === stamp &&
        photoIdsFor(record).every(
          key => photoKeys.has(key)
        )
      ) {
        // 서버와 동일하고 사진도 모두 있으면 기기 기록 재사용
        merged.set(id, record);

      } else {
        // 다른 기기에서 변경했거나 사진이 없으면 다운로드
        needed.push(id);
      }
    }

    // 변경된 본문만 가져온다. 응답이 불완전하면 기존 기록을 유지한다.
    syncStep = '변경된 기록 조회';
    const photos = new Map();
    for (let i = 0; i < needed.length; i += 20) {
      const ids = needed.slice(i, i + 20);
      const missing = new Set(ids);
      const { data, error } = await client
        .from('frt_activity_records')
        .select('record_id,updated_at,data')
        .eq('user_id', owner)
        .in('record_id', ids);
      if (error) throw error;
      if (!active()) return;
      for (const row of data) {
        const id = row.record_id;
        if (!missing.delete(id) || row.data?.id == null ||
            String(row.data.id) !== id || row.updated_at !== server.get(id)) {
          throw new Error('기록이 변경됐거나 응답이 올바르지 않아요.');
        }
        const { _frtPhotoEntries = [], ...record } = row.data;
        if (!Array.isArray(_frtPhotoEntries)) {
          throw new Error('기록 사진 형식을 확인하지 못했어요.');
        }
        photos.set(id, _frtPhotoEntries);
        merged.set(id, record);
      }
      if (missing.size) throw new Error('일부 기록을 받지 못했어요.');
    }

    // 다른 탭이 먼저 동기화를 마쳤으면 그 결과를 덮어쓰지 않는다.
    const generation = snapshot.frtSyncGeneration;
    const latest = FRT_USE_RECORD_DB
      ? await frtLoadAccountCache(owner)
      : frtReadRecordsCache(owner);
    if (!active()) return;
    if (latest.frtSyncGeneration !== generation) return retry();

    syncStep = '변경된 사진 저장';
    for (const [id, entries] of photos) {
      if (!active()) return;
      if (conflicts.has(id)) {

        // 복구 도중 새로운 편집이 발생한 경우 보호
        if (
          latest.pending[id]?.token !==
            snapshot.pending[id].token ||
          settingsKey(
            merged.get(id)?.publishedPhotoSettings
          ) !==
          settingsKey(
            previous.get(id)?.publishedPhotoSettings
          )
        ) {
          continue;
        }

        // 서버 기록 및 사진 복구
        await frtStoreRemotePhotos(entries, owner);

        conflicts.delete(id);

      } else if (!latest.pending[id]) {
        await frtStoreRemotePhotos(entries, owner);
      }
    }

    syncStep = '기록 병합';
    let mergedRecords;
    let hasPending;
    await updateCache(cache => {
      if (cache.frtSyncGeneration !== generation) return;

      // 다른 탭에서 충돌 상태가 변경된 경우 재확인
      for (const id of conflicts) {
        if (!cache.pending[id]) return;
      }

      // 서버 저장 및 복구가 확인된 기록만 대기 해제
      for (const [id, stamp] of confirmed) {
        if (
          !conflicts.has(id) &&
          server.get(id) === stamp &&
          cache.pending[id]?.token ===
            snapshot.pending[id].token
        ) {
          delete cache.pending[id];
        }
      }
      const local = new Map(cache.records.map(r => [String(r.id), r]));
      for (const [id, change] of Object.entries(cache.pending)) {
        server.delete(id);
        if (change.action === 'delete') {
          merged.delete(id);
        } else if (local.has(id)) {
          merged.set(id, local.get(id));
        } else {
          throw new Error('전송 대기 기록을 찾지 못했어요.');
        }
      }
      mergedRecords = [...merged.values()].sort((a, b) => Number(b.id) - Number(a.id));
      cache.records = mergedRecords;
      cache.frtVersionsV1 = [...server];
      cache.frtSyncGeneration = (generation || 0) + 1;
      // 충돌한 기록만 남아 있으면 즉시 재전송하지 않음
      hasPending = Object.keys(cache.pending).some(
        id => !conflicts.has(id)
      );
    });
    if (!active()) return;
    if (!mergedRecords) return retry();



    runRecords = mergedRecords;

    if (conflicts.size) {
      frtSetRecordsStatus(
        `편집 설정 ${conflicts.size}건의 서버 버전이 달라 기기에 보관했어요.`,
        true
      );
    } else {
      frtSetRecordsStatus(
        hasPending
          ? '저장한 기록을 전송하고 있어요.'
          : ''
      );
    }

    // STEP 6-7-6 동기화 완료 후 프로필 갱신 통합
    syncStep = '화면 갱신';
    frtRenderAccountRecords(true);

    // STEP 5-7-7-7-6-11-C-3
    // 정상 동기화가 완료된 시각만 저장
    if (
      isCurrentAccount() &&
      !hasPending &&
      !conflicts.size
    ) {
      state.lastCleanSyncAt = performance.now();
    }

    if (hasPending) {
      frtScheduleRecordsSync();
    }
  } catch (error) {
    console.error(
      'FreeRunTrip 계정 기록 동기화 실패:',
      error
    );

        if (isCurrentAccount()) {
      const kind = String(error?.name || 'Error');
      const code = String(error?.code ?? '');

      const label = /^[a-zA-Z]{1,40}$/.test(kind)
        ? kind
        : 'Error';

      const detail = /^[A-Z0-9_]{1,24}$/.test(code)
        ? ' / ' + code
        : '';

      frtSetRecordsStatus(
        `동기화 실패 [${syncStep}] ${label}${detail}`,
        true
      );
    }
    } finally {
    if (state.flight === flight) {
      state.flight = null;

      // 동기화 실패 또는 긴 동기화 도중 화면에 복귀한 경우
      const refresh =
        flight.resumed &&
        (
          state.failed ||
          Date.now() - flight.started >= 1500
        );

      // 실제 변경 사항 또는 필요한 재조회만 한 번 예약
      if (flight.again || refresh) {
        frtScheduleRecordsSync(400);
      }
    }
  }
}
function frtSetRecordsStatus(
  text,
  failed = false
) {
  frtRecordsState.status = text;
  frtRecordsState.failed = failed;

  const parents = [
    document.getElementById('records'),
    document.getElementById(
      'profileRecentRuns'
    )?.parentElement
  ];

  for (const parent of parents) {
    if (!parent) continue;

    let box = parent.querySelector(
      '[data-frt-record-sync]'
    );

    if (!box) {
      box = document.createElement('div');
      box.dataset.frtRecordSync = 'true';
      box.setAttribute('role', 'status');

      box.style.cssText =
        'padding:10px 16px;' +
        'font-size:13px;' +
        'line-height:1.5;';

      parent.prepend(box);
    }

    box.textContent = text;
  }
}

// STEP 6-7-6 프로필 자동 갱신 중복 방지
let frtProfileSyncTimer = null;

// STEP 6-8-2-6 게시물 상세 화면 유지
let frtProfileWait = null;

function frtRefreshProfileAfterSync(owner, epoch) {
  // 이전 대기 작업 정리
  frtProfileWait?.disconnect();
  frtProfileWait = null;

  // 로그인 계정 및 동기화 상태 확인
  if (
    !frtRecordsState.ready ||
    frtRecordsState.owner !== owner ||
    frtRecordsState.epoch !== epoch
  ) {
    return;
  }

  const grid = document.getElementById(
    'profileRecentRuns'
  );

  if (!grid) return;

  // 게시물 상세 화면을 보고 있다면 갱신 보류
  if (
    grid.classList.contains('frt-profile-expanded')
  ) {
    frtProfileWait = new MutationObserver(() => {
      if (
        !grid.classList.contains('frt-profile-expanded')
      ) {
        frtRefreshProfileAfterSync(owner, epoch);
      }
    });

    frtProfileWait.observe(grid, {
      attributes: true,
      attributeFilter: ['class']
    });

    return;
  }

  // 격자 화면에서 기존 사진을 유지하며 갱신
  renderRecordProfileFeed(true);
}

function frtRenderAccountRecords(fromSync = false) {
  // 운동 기록 목록은 기존처럼 즉시 갱신
  renderRunRecords();

  if (fromSync) {
    const { owner, epoch } = frtRecordsState;

    // 이전에 예약된 프로필 갱신 취소
    clearTimeout(frtProfileSyncTimer);

    frtProfileSyncTimer = setTimeout(() => {
      frtProfileSyncTimer = null;

      // STEP 6-8-2-6 상세 화면 유지 및 갱신 보류
      frtRefreshProfileAfterSync(owner, epoch);

    }, 450);

  } else {
    // 직접 요청 및 계정 전환은 즉시 처리
    renderRecordProfileFeed();
  }

  // 월간 리포트 기존 방식 유지
  renderMonthlyReport();

  frtSetRecordsStatus(
    frtRecordsState.status,
    frtRecordsState.failed
  );
}

// STEP 6-5-31-4 계정 전환 중 늦게 도착한 조회 결과 무시
async function frtLoadCurrentRecords(owner, epoch) {
  const isCurrent = () =>
    frtRecordsState.owner === owner &&
    frtRecordsState.epoch === epoch;

  if (!isCurrent()) return null;

  try {
    const cache = await frtLoadAccountCache(owner);

    return isCurrent()
      ? cache.records
      : null;

  } catch (error) {
    if (!isCurrent()) return null;

    throw error;
  }
}
// STEP 6-5-31-5 IndexedDB 전환 스위치
const FRT_USE_RECORD_DB = true;

// STEP 6-5-31-8B-1 계정 기록 중복 조회 방지
let frtRecordSwitchTask = null;
let frtRecordAppInitialized = false;

function frtSwitchRecordAccount(user, options = {}) {
  const owner = user?.id || 'guest';

  if (frtRecordSwitchTask?.owner === owner) {
    return frtRecordSwitchTask.promise;
  }

  const task = { owner };

  frtRecordSwitchTask = task;

  task.promise = frtSwitchRecordAccountOnce(
    task,
    options
  ).finally(() => {
    if (frtRecordSwitchTask === task) {
      frtRecordSwitchTask = null;
    }
  });

  return task.promise;
}

async function frtSwitchRecordAccountOnce(
  task,
  { navigate = true } = {}
) {
  const { owner } = task;
  const state = frtRecordsState;

  if (state.owner === owner && state.ready) {
    return;
  }

    // STEP 6-5-31-6-7B 계정 전환 전 RunTrip 저장 완료 대기
  if (frtRunTripSaveTask) {
    try {
      const saved = await frtRunTripSaveTask;

      if (!saved) return;

    } catch (error) {
      console.error(
        '계정 전환 중 RunTrip 저장 오류',
        error
      );

      return;
    }
  }

  if (frtRecordSwitchTask !== task) return;

  const initial = state.owner === null;

  /*
    다른 탭에서 계정이 변경된 경우에도
    진행 중인 기록이 새 계정으로 넘어가지 않도록 처리한다.
  */
  if (
    !initial &&
    (
      isRunning ||
      (paused && seconds > 0) ||
      isRunTripFollowing ||
      isRunTripPaused
    )
  ) {
    if (
      isRunTripFollowing ||
      isRunTripPaused
    ) {
      saveActiveRunTripState();
    } else {
      try {
        const saved = await saveRunRecord();

        if (!saved) {
          throw new Error('저장 완료 확인 실패');
        }

      } catch (error) {
        console.error(
          '계정 전환 중 기록 저장 실패:',
          error
        );

        alert(
          '러닝 기록을 저장하지 못해 자동 새로고침을 중단했어요.'
        );

        return;
      }
    }

    if (frtRecordSwitchTask !== task) return;

    state.ready = false;
    runRecords = [];
    selectedDetailRecord = null;

    document.body.style.visibility =
      'hidden';

    window.location.reload();
    return;
  }

  clearTimeout(state.timer);

  // STEP 5-7-7-7-6-11-C-4
  // 계정 변경 시 예약 및 최근 동기화 시각 초기화
  state.timer = null;
  state.lastCleanSyncAt = null;

  state.epoch++;
  state.owner = owner;
  state.flight = null;
  state.ready = false;

  runRecords = [];
  selectedDetailRecord = null;
  pendingRunTripPhotoContext = null;
  activeRunTripPhotoIds = [];
  completedRunTripRecordId = null;

    const epoch = state.epoch;

  const isCurrent = () =>
    state.owner === owner &&
    state.epoch === epoch;

  try {
    if (FRT_USE_RECORD_DB && owner !== 'guest') {
      frtSetRecordsStatus(
        '기록을 불러오고 있어요.'
      );

      frtRenderAccountRecords();

      const records = await frtLoadCurrentRecords(
        owner,
        epoch
      );

      if (!isCurrent() || records === null) {
        return;
      }

      runRecords = records;

    } else {
      runRecords = frtReadRecordsCache(owner).records;
    }

    state.ready = true;

    frtSetRecordsStatus(
      owner === 'guest'
        ? '게스트 기록은 이 브라우저에만 저장돼요.'
        : '이 계정의 기기 저장 기록을 불러왔어요.'
    );
    } catch (error) {
    if (!isCurrent()) return;

    console.error(
      '계정 기록 읽기 실패:',
      error
    );

        frtSetRecordsStatus(
      '저장된 기록을 읽지 못했어요. 페이지를 새로고침해 주세요.',
      true
    );

    return;
  }

  frtRenderAccountRecords();

  if (!frtRecordAppInitialized) {
    frtRecordAppInitialized = true;
    initializeAppWithRunTripRecovery();

  } else if (navigate) {
    openAppPage('home');
  }

  frtScheduleRecordsSync(0);
}
function frtWriteRecordsSnapshot(serialized) {
  if (!frtRecordsState.ready) {
    throw new Error(
      '계정 확인 후 다시 저장해 주세요.'
    );
  }

    const records = JSON.parse(serialized);
  const cache = frtReadRecordsCache();

  frtApplyRecordChanges(cache, records);

  // 기록과 서버 동기화 대기 정보를 함께 저장한다.
  localStorage.setItem(
    frtRecordsKey(),
    JSON.stringify(cache)
  );
}

// STEP 5-7-7-7-6-4-F-1
// 편집 설정만 변경된 운동 기록 확인
function frtPhotoSettingsBase(cache, id, before, after) {

  // 신규 기록 및 전체 저장 대기 기록 제외
  const pending = cache.pending[id];

  if (!before || !after || (pending && (
    pending.action !== 'upsert' || !pending.photoSettingsBase
  ))) {
    return null;
  }

  // 동일한 운동 기록인지 확인
  if (
    String(before.id) !== id ||
    String(after.id) !== id
  ) {
    return null;
  }

  // 편집 설정과 나머지 운동 기록 분리
  const {
    publishedPhotoSettings: oldSettings,
    ...oldRest
  } = before;

  const {
    publishedPhotoSettings: next,
    ...newRest
  } = after;

  // 편집 설정 형식 확인
  if (
    next?.version !== 1 ||
    Array.isArray(next)
  ) {
    return null;
  }

  // 실제 편집 설정 변경 여부 확인
  if (
    JSON.stringify(oldSettings) ===
    JSON.stringify(next)
  ) {
    return null;
  }

  // 사진 및 나머지 운동 기록의 변경 여부 확인
  if (
    JSON.stringify(oldRest) !==
    JSON.stringify(newRest)
  ) {
    return null;
  }

  // 연속 편집 시 기존 서버 수정 시각 유지
  const stamp = pending
    ? pending.photoSettingsBase
    : new Map(cache.frtVersionsV1 || []).get(id);

  return typeof stamp === 'string' &&
    Number.isFinite(Date.parse(stamp))
    ? stamp
    : null;
}
// STEP 6-5-31-6-1 운동 기록 변경사항 공통 처리
function frtApplyRecordChanges(cache, records) {
  const previous = new Map(
    cache.records.map(function (record) {
      return [String(record.id), record];
    })
  );

  const current = new Map(
    records.map(function (record) {
      return [String(record.id), record];
    })
  );

  for (const [id, record] of current) {
    if (record.id == null) {
      throw new Error('기록 ID가 없습니다.');
    }

    if (
      JSON.stringify(record) !==
      JSON.stringify(previous.get(id))
    ) {
      // STEP 5-7-7-7-6-4-F-2
      // 편집 설정만 변경된 기록 구분
      const base = frtPhotoSettingsBase(
        cache,
        id,
        previous.get(id),
        record
      );

      cache.pending[id] = {
        action: 'upsert',
        token: crypto.randomUUID(),
        ...(base ? { photoSettingsBase: base } : {})
      };
    }
  }

  for (const id of previous.keys()) {
    if (!current.has(id)) {
      cache.pending[id] = {
        action: 'delete',
        token: crypto.randomUUID()
      };
    }
  }

    cache.records = records;
}

/*
  기록 저장 안정화:
  장시간 러닝/RunTrip의 GPS 진단 로그를 기록마다 전부 localStorage에
  보관하면 Safari 저장 용량을 초과해 종료 저장이 예외로 중단될 수 있다.
  화면/거리/GPS 측정 로직은 그대로 두고, 기록에 첨부하는 진단 로그만
  최근 샘플로 제한한다. 저장 공간이 부족하면 기존 기록의 진단 로그를
  제거한 경량 사본으로 한 번 더 저장한다.
*/
const RECORD_GPS_DIAGNOSTIC_LIMIT = 300;

function getGpsDiagnosticsForRecord(sourceLog) {
  if (!Array.isArray(sourceLog)) {
    return [];
  }

  return sourceLog
    .slice(-RECORD_GPS_DIAGNOSTIC_LIMIT)
    .map(function (entry) {
      return { ...entry };
    });
}

function persistLocalRunRecordsSafely(nextRecords) {
  const serializedRecords =
    JSON.stringify(nextRecords);

  const estimatedBytes =
    new Blob([
      serializedRecords
    ]).size;

  console.log(
    'FreeRunTrip 기록 저장 용량 진단:',
    {
      recordCount:
        Array.isArray(nextRecords)
          ? nextRecords.length
          : 0,

      estimatedBytes:
        estimatedBytes,

      estimatedMegabytes:
        Number(
          (
            estimatedBytes /
            1024 /
            1024
          ).toFixed(2)
        )
    }
  );

  try {
    frtWriteRecordsSnapshot(
      serializedRecords
    );

    return {
      success: true,
      records: nextRecords,
      compacted: false
    };
  } catch (error) {
  console.warn(
    '기록 전체 저장 실패, GPS 진단 로그를 정리해 다시 저장합니다:',
    {
      name:
        error?.name || '',

      message:
        error?.message || '',

      estimatedBytes:
        estimatedBytes,

      estimatedMegabytes:
        Number(
          (
            estimatedBytes /
            1024 /
            1024
          ).toFixed(2)
        ),

      error:
        error
    }
  );
}

  const compactedRecords = nextRecords.map(function (record) {
    if (!record || typeof record !== 'object') {
      return record;
    }

    return {
      ...record,
      gpsDiagnostics: []
    };
  });
 const compactedSerializedRecords =
  JSON.stringify(compactedRecords);

const compactedEstimatedBytes =
  new Blob([
    compactedSerializedRecords
  ]).size;

console.log(
  'FreeRunTrip GPS 정리 후 기록 용량:',
  {
    estimatedBytes:
      compactedEstimatedBytes,

    estimatedMegabytes:
      Number(
        (
          compactedEstimatedBytes /
          1024 /
          1024
        ).toFixed(2)
      )
  }
);
  try {
    frtWriteRecordsSnapshot(
     compactedSerializedRecords
    );

    return {
      success: true,
      records: compactedRecords,
      compacted: true
    };
  } catch (error) {
  console.warn(
    'GPS 진단 로그 정리 후에도 저장 실패, 중복 실제 경로 좌표를 정리해 다시 저장합니다:',
    {
      name:
        error?.name || '',

      message:
        error?.message || '',

      estimatedBytes:
        compactedEstimatedBytes,

      estimatedMegabytes:
        Number(
          (
            compactedEstimatedBytes /
            1024 /
            1024
          ).toFixed(2)
        ),

      error:
        error
    }
  );
}

const routeCompactedRecords =
  compactedRecords.map(
    function (record) {
      if (
        !record ||
        typeof record !== 'object'
      ) {
        return record;
      }

      const validRouteSegments =
        Array.isArray(record.routeSegments)
          ? record.routeSegments.filter(
              function (segment) {
                return (
                  Array.isArray(segment) &&
                  segment.length >= 2
                );
              }
            )
          : [];

      /*
        routeSegments가 정상적으로 존재하면
        routeCoordinates는 같은 실제 이동 경로를
        중복 보관하는 데이터이므로 제거한다.

        기록 상세는 routeSegments를 우선 사용하므로
        실제 지도 경로는 그대로 유지된다.

        RunTrip의 plannedRouteCoordinates는
        예정 경로 표시용이므로 절대 제거하지 않는다.
      */
      if (validRouteSegments.length > 0) {
        return {
          ...record,
          routeCoordinates: []
        };
      }

      return record;
    }
  );

const routeCompactedSerializedRecords =
  JSON.stringify(
    routeCompactedRecords
  );

const routeCompactedEstimatedBytes =
  new Blob([
    routeCompactedSerializedRecords
  ]).size;

console.log(
  'FreeRunTrip 중복 경로 정리 후 기록 용량:',
  {
    estimatedBytes:
      routeCompactedEstimatedBytes,

    estimatedMegabytes:
      Number(
        (
          routeCompactedEstimatedBytes /
          1024 /
          1024
        ).toFixed(2)
      )
  }
);

try {
  frtWriteRecordsSnapshot(
   routeCompactedSerializedRecords
  );

  return {
    success: true,
    records: routeCompactedRecords,
    compacted: true
  };
} catch (error) {
  console.error(
    '기록 저장 최종 실패:',
    {
      name:
        error?.name || '',

      message:
        error?.message || '',

      estimatedBytes:
        routeCompactedEstimatedBytes,

      estimatedMegabytes:
        Number(
          (
            routeCompactedEstimatedBytes /
            1024 /
            1024
          ).toFixed(2)
        ),

      error:
        error
    }
  );

  return {
    success: false,
    records: nextRecords,
    compacted: false,
    error: error
  };
}
}

let selectedPaceMood =
  localStorage.getItem('selectedPaceMood') ||
  '마음 환기 Pace';

let runStartTime = null;
let splitRecords = [];
let nextSplitDistanceMeters = 1000;
let splitStartElapsedSeconds = 0;
let lastGpsElapsedSeconds = 0;

/* ========================================
   FreeRunTrip 음성 안내 V1
   - GPS 계산 / 저장 / 도착 판정과 분리된 부가 기능
   - 기본 재생: Web Speech API (iPhone Safari 포함)
   - ElevenLabs 등 녹음 음원은 key별 URL 등록 시 우선 재생
======================================== */

const FREERUNTRIP_VOICE_LANGUAGE = 'ko-KR';

const freeRunTripVoiceAudioRegistry =
  Object.create(null);

const freeRunTripSharedAudioPlayer =
  new Audio();

freeRunTripSharedAudioPlayer.preload =
  'auto';

freeRunTripSharedAudioPlayer.playsInline =
  true;

let freeRunTripActiveVoiceAudio =
  freeRunTripSharedAudioPlayer;

let freeRunTripVoiceUnlocked = false;
let freeRunTripAudioQueue = [];
let freeRunTripAudioQueueRunning = false;
let freeRunTripDynamicVoiceObjectUrl = null;
let freeRunTripDynamicVoiceRequestId = 0;
let nextRunningVoiceDistanceMeters = 1000;
// 도착 음성 우선권: 상단 배너 표시 상태와 독립적으로 관리
let runTripArrivalVoiceToken = null;

// 고정 MP3 재생 대기를 취소하고 정리하는 함수
let freeRunTripRegisteredVoiceCancel = null;

// 취소된 MP3 큐의 이벤트 리스너를 정리하는 함수
let freeRunTripQueuedAudioCleanup = null;
function playFreeRunTripRegisteredAudioNow(
  key
) {
  const safeKey =
    String(key || '').trim();

  const audioUrl =
    freeRunTripVoiceAudioRegistry[
      safeKey
    ];

  if (!audioUrl) {
    return false;
  }

  try {
    freeRunTripAudioQueue = [];
    freeRunTripAudioQueueRunning = false;

    freeRunTripSharedAudioPlayer.pause();
    freeRunTripSharedAudioPlayer.currentTime = 0;
    freeRunTripSharedAudioPlayer.src =
      audioUrl;

    freeRunTripActiveVoiceAudio =
      freeRunTripSharedAudioPlayer;

    const playPromise =
      freeRunTripSharedAudioPlayer.play();

    freeRunTripVoiceUnlocked = true;

    if (
      playPromise &&
      typeof playPromise.catch ===
        'function'
    ) {
      playPromise.catch(
        function (error) {
          console.warn(
            'FreeRunTrip 시작 MP3 재생 실패:',
            safeKey,
            error
          );
        }
      );
    }

    return true;
  } catch (error) {
    console.warn(
      'FreeRunTrip 시작 MP3 재생 예외:',
      safeKey,
      error
    );

    return false;
  }
}

function playNextFreeRunTripQueuedAudio() {
  if (
    freeRunTripAudioQueueRunning ||
    freeRunTripAudioQueue.length === 0
  ) {
    return;
  }

  const nextItem = freeRunTripAudioQueue.shift();

  if (!nextItem) {
    return;
  }

  freeRunTripAudioQueueRunning = true;

  let finished = false;

  const cleanup = function () {
    freeRunTripSharedAudioPlayer.removeEventListener(
      'ended',
      finishCurrentItem
    );

    freeRunTripSharedAudioPlayer.removeEventListener(
      'error',
      finishCurrentItem
    );

    if (freeRunTripQueuedAudioCleanup === cleanup) {
      freeRunTripQueuedAudioCleanup = null;
    }

    finished = true;
  };

  const finishCurrentItem = function () {
    if (finished) {
      return;
    }

    cleanup();

    freeRunTripAudioQueueRunning = false;
    playNextFreeRunTripQueuedAudio();
  };

  freeRunTripQueuedAudioCleanup = cleanup;

  freeRunTripSharedAudioPlayer.addEventListener(
    'ended',
    finishCurrentItem
  );

  freeRunTripSharedAudioPlayer.addEventListener(
    'error',
    finishCurrentItem
  );

  try {
    freeRunTripSharedAudioPlayer.pause();
    freeRunTripSharedAudioPlayer.currentTime = 0;
    freeRunTripSharedAudioPlayer.src = nextItem.url;

    const playPromise =
      freeRunTripSharedAudioPlayer.play();

    if (
      playPromise &&
      typeof playPromise.catch === 'function'
    ) {
      playPromise.catch(function (error) {
        console.warn(
          'FreeRunTrip 큐 MP3 재생 실패:',
          nextItem.key,
          error
        );

        finishCurrentItem();
      });
    }
  } catch (error) {
    console.warn(
      'FreeRunTrip 큐 MP3 재생 예외:',
      nextItem.key,
      error
    );

    finishCurrentItem();
  }
}

function queueFreeRunTripVoiceAudio(
  key
) {
  const safeKey =
    String(key || '').trim();

  const audioUrl =
    freeRunTripVoiceAudioRegistry[
      safeKey
    ];

  if (!audioUrl) {
    return false;
  }

  freeRunTripAudioQueue.push({
    key: safeKey,
    url: audioUrl
  });

  playNextFreeRunTripQueuedAudio();

  return true;
}

function unlockFreeRunTripVoiceGuidance() {
  prepareFreeRunTripVoiceGuidance();

  if (freeRunTripVoiceUnlocked) {
    return;
  }

  freeRunTripVoiceUnlocked = true;
}

function prepareFreeRunTripVoiceGuidance() {
  if (
    'speechSynthesis' in window &&
    typeof window.speechSynthesis.getVoices === 'function'
  ) {
    window.speechSynthesis.getVoices();
  }
}

function getFreeRunTripKoreanVoice() {
  if (
    !('speechSynthesis' in window) ||
    typeof window.speechSynthesis.getVoices !== 'function'
  ) {
    return null;
  }

  const voices =
    window.speechSynthesis.getVoices();

  if (!Array.isArray(voices) || voices.length === 0) {
    return null;
  }

  return (
    voices.find(function (voice) {
      return (
        String(voice.lang || '')
          .toLowerCase() ===
        FREERUNTRIP_VOICE_LANGUAGE.toLowerCase()
      );
    }) ||
    voices.find(function (voice) {
      return String(voice.lang || '')
        .toLowerCase()
        .startsWith('ko');
    }) ||
    null
  );
}

function registerFreeRunTripVoiceAudio(
  key,
  audioUrl
) {
  const safeKey =
    String(key || '').trim();

  const safeUrl =
    String(audioUrl || '').trim();

  if (!safeKey || !safeUrl) {
    return false;
  }

  freeRunTripVoiceAudioRegistry[
    safeKey
  ] = safeUrl;

  return true;
}

function cancelFreeRunTripVoiceGuidance() {
  runTripArrivalVoiceToken = null;

  if (freeRunTripRegisteredVoiceCancel) {
    freeRunTripRegisteredVoiceCancel();
  }

  if (freeRunTripQueuedAudioCleanup) {
    freeRunTripQueuedAudioCleanup();
  }

  freeRunTripAudioQueue = [];
  freeRunTripAudioQueueRunning = false;
  freeRunTripDynamicVoiceRequestId++;

  try {
    freeRunTripSharedAudioPlayer.pause();
    freeRunTripSharedAudioPlayer.currentTime = 0;
  } catch (error) {
    console.warn(
      'FreeRunTrip MP3 정지 실패:',
      error
    );
  }

  if (freeRunTripDynamicVoiceObjectUrl) {
    URL.revokeObjectURL(
      freeRunTripDynamicVoiceObjectUrl
    );

    freeRunTripDynamicVoiceObjectUrl = null;
  }

  if ('speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch (error) {
      console.warn(
        'FreeRunTrip TTS 정지 실패:',
        error
      );
    }
  }
}

function speakFreeRunTripTts(text) {
  if (
    !('speechSynthesis' in window) ||
    typeof SpeechSynthesisUtterance ===
      'undefined'
  ) {
    console.warn(
      '이 브라우저에서는 음성 안내 TTS를 사용할 수 없습니다.'
    );

    return false;
  }

  const message =
    String(text || '').trim();

  if (!message) {
    return false;
  }

  try {
    const utterance =
      new SpeechSynthesisUtterance(
        message
      );

    utterance.lang =
      FREERUNTRIP_VOICE_LANGUAGE;

    utterance.rate = 0.95;
    utterance.pitch = 1;
    utterance.volume = 1;

    const koreanVoice =
      getFreeRunTripKoreanVoice();

    if (koreanVoice) {
      utterance.voice =
        koreanVoice;
    }

    /*
      iPhone Safari에서 speechSynthesis가
      일시정지 상태로 남는 경우를 대비한다.
    */
    if (
      window.speechSynthesis.paused
    ) {
      window.speechSynthesis.resume();
    }

    window.speechSynthesis.speak(
      utterance
    );

    return true;
  } catch (error) {
    console.error(
      'FreeRunTrip TTS 재생 실패:',
      error
    );

    return false;
  }
}

function speakFreeRunTripVoice(
  text,
  options = {}
) {
  const message =
    String(text || '').trim();

  if (!message) {
    return;
  }

  const voiceKey =
    String(options.key || '').trim();

  console.log(
    'FreeRunTrip 음성 안내 문장:',
    message
  );

  if (options.interrupt === true) {
    cancelFreeRunTripVoiceGuidance();
  }

  if (
    voiceKey &&
    queueFreeRunTripVoiceAudio(
      voiceKey
    )
  ) {
    return;
  }

  /*
    등록 MP3가 아직 없는 동적 문장은
    개발 중 확인용 TTS fallback을 유지한다.
    iPhone Safari에서는 TTS가 재생되지 않을 수 있으므로
    최종 제품에서는 동적 음성 생성/숫자 음원 조합으로 교체한다.
  */
  speakFreeRunTripTts(message);
}

function getRunningDynamicVoiceUrl() {
  if (
    window.location.hostname === 'localhost' ||
    window.location.hostname === '127.0.0.1'
  ) {
    return 'https://freeruntrip.vercel.app/api/running-tts';
  }

  return '/api/running-tts';
}

async function requestRunningDynamicVoice(
  text,
  options = {}
) {
  const signal = options.signal;
  const message = String(text || '').trim();

  if (
    !message ||
    signal?.aborted ||
    runTripArrivalVoiceToken !== null
  ) {
    return false;
  }

  if (options.interrupt !== false) {
    cancelFreeRunTripVoiceGuidance();
  }

  const requestId = ++freeRunTripDynamicVoiceRequestId;
  const audio = freeRunTripSharedAudioPlayer;

  let objectUrl = null;
  let timeoutId = null;
  let finished = false;
  let success = false;
  let playbackStarted = false;
  let resolveFinished;

  const interruptedEvents = [
    'pause',
    'abort',
    'emptied',
    'loadstart'
  ];

  const finishedPromise = new Promise(function (resolve) {
    resolveFinished = resolve;
  });

  function isRequestCurrent() {
    if (
      finished ||
      signal?.aborted ||
      requestId !== freeRunTripDynamicVoiceRequestId ||
      runTripArrivalVoiceToken !== null
    ) {
      return false;
    }

    try {
      return (
        typeof options.isCurrent !== 'function' ||
        options.isCurrent()
      );
    } catch (error) {
      return false;
    }
  }

  function ownsPlayer() {
    return (
      objectUrl !== null &&
      freeRunTripDynamicVoiceObjectUrl === objectUrl &&
      audio.src === objectUrl
    );
  }

  function canClaimPlayer() {
    if (options.interrupt !== false) {
      return true;
    }

    return (
      !freeRunTripAudioQueueRunning &&
      freeRunTripAudioQueue.length === 0 &&
      !freeRunTripRegisteredVoiceCancel &&
      (
        audio.paused ||
        audio.ended ||
        audio.src === freeRunTripDynamicVoiceObjectUrl
      )
    );
  }

  function finish(succeeded) {
    if (finished) {
      return success;
    }

    const stopOwnedAudio =
      succeeded !== true && ownsPlayer();

    finished = true;
    success = succeeded === true;

    audio.removeEventListener('ended', handleEnded);
    audio.removeEventListener('error', handleError);
    audio.removeEventListener('playing', handlePlaying);

    interruptedEvents.forEach(function (eventName) {
      audio.removeEventListener(
        eventName,
        handleInterrupted
      );
    });

    signal?.removeEventListener('abort', handleAbort);

    if (timeoutId !== null) {
      clearTimeout(timeoutId);
      timeoutId = null;
    }

    if (stopOwnedAudio) {
      try {
        audio.pause();
        audio.currentTime = 0;
      } catch (error) {
        console.warn(
          'FreeRunTrip 동적 음성 정지 실패:',
          error
        );
      }
    }

    if (objectUrl !== null) {
      if (
        freeRunTripDynamicVoiceObjectUrl === objectUrl
      ) {
        freeRunTripDynamicVoiceObjectUrl = null;
      }

      URL.revokeObjectURL(objectUrl);
      objectUrl = null;
    }

    resolveFinished(success);

    return success;
  }

  function handleAbort() {
    finish(false);
  }

  function handleEnded() {
    finish(
      ownsPlayer() &&
      isRequestCurrent() &&
      audio.ended
    );
  }

  function handleError() {
    finish(false);
  }

  function handleInterrupted(event) {
    const naturalEndPause =
      event?.type === 'pause' && audio.ended;

    if (
      !ownsPlayer() ||
      !isRequestCurrent() ||
      (audio.paused && !naturalEndPause)
    ) {
      finish(false);
    }
  }

  function handlePlaying() {
    if (finished) {
      return;
    }

    if (!ownsPlayer() || !isRequestCurrent()) {
      finish(false);
      return;
    }

    if (!playbackStarted) {
      playbackStarted = true;

      if (
        typeof options.onPlaybackStart === 'function'
      ) {
        try {
          options.onPlaybackStart();
        } catch (error) {
          console.warn(
            'FreeRunTrip 음성 시작 콜백 실패:',
            error
          );
        }
      }
    }
  }

  signal?.addEventListener(
    'abort',
    handleAbort,
    { once: true }
  );

  try {
    if (!isRequestCurrent()) {
      return finish(false);
    }

    console.log(
      'FreeRunTrip Typecast 요청:',
      message
    );

    const response = await Promise.race([
      fetch(getRunningDynamicVoiceUrl(), {
        method: 'POST',

        headers: {
          'Content-Type': 'application/json'
        },

        body: JSON.stringify({
          text: message
        }),

        signal
      }),

      finishedPromise
    ]);

    if (finished) {
      return success;
    }

    if (!isRequestCurrent()) {
      return finish(false);
    }

    if (!response.ok) {
      let errorMessage =
        '일반 러닝 음성 생성에 실패했습니다.';

      try {
        const errorData = await Promise.race([
          response.json(),
          finishedPromise
        ]);

        if (errorData?.error) {
          errorMessage = String(errorData.error);
        }
      } catch (error) {
        // JSON 오류 응답이 아니면 기본 문구를 사용한다.
      }

      throw new Error(errorMessage);
    }

    const audioBlob = await Promise.race([
      response.blob(),
      finishedPromise
    ]);

    if (finished) {
      return success;
    }

    if (!isRequestCurrent() || !canClaimPlayer()) {
      return finish(false);
    }

    if (!audioBlob || audioBlob.size <= 0) {
      throw new Error(
        '생성된 음성 데이터가 없습니다.'
      );
    }

    objectUrl = URL.createObjectURL(audioBlob);

    if (!isRequestCurrent() || !canClaimPlayer()) {
      return finish(false);
    }

    audio.pause();
    audio.currentTime = 0;

    if (freeRunTripDynamicVoiceObjectUrl) {
      URL.revokeObjectURL(
        freeRunTripDynamicVoiceObjectUrl
      );
    }

    freeRunTripDynamicVoiceObjectUrl = objectUrl;

    audio.src = objectUrl;
    freeRunTripActiveVoiceAudio = audio;

    audio.addEventListener('ended', handleEnded);
    audio.addEventListener('error', handleError);
    audio.addEventListener('playing', handlePlaying);

    interruptedEvents.forEach(function (eventName) {
      audio.addEventListener(
        eventName,
        handleInterrupted
      );
    });

    const requestedTimeout = Number(options.timeoutMs);

    timeoutId = setTimeout(
      function () {
        finish(false);
      },
      Number.isFinite(requestedTimeout) &&
      requestedTimeout > 0
        ? Math.max(5000, requestedTimeout)
        : 20000
    );

    if (!isRequestCurrent()) {
      return finish(false);
    }

    const playPromise = audio.play();

    freeRunTripVoiceUnlocked = true;

    const startedPromise = Promise.resolve(
      playPromise
    ).then(function () {
      if (finished) {
        return success;
      }

      handlePlaying();

      if (finished) {
        return success;
      }

      if (
        options.waitForEnd !== true &&
        timeoutId !== null
      ) {
        clearTimeout(timeoutId);
        timeoutId = null;
      }

      return true;
    });

    const started = await Promise.race([
      startedPromise,
      finishedPromise
    ]);

    if (finished) {
      return success;
    }

    if (!started) {
      return finish(false);
    }

    console.log(
      'FreeRunTrip Typecast 재생 시작:',
      message
    );

    return options.waitForEnd === true
      ? await finishedPromise
      : true;
  } catch (error) {
    finish(false);

    if (
      error?.name !== 'AbortError' &&
      !signal?.aborted &&
      requestId === freeRunTripDynamicVoiceRequestId
    ) {
      console.error(
        'FreeRunTrip Typecast 재생 실패:',
        error
      );
    }

    return false;
  }
}
function formatFreeRunTripVoiceDuration(
  totalSeconds
) {
  const safeSeconds =
    Math.max(
      0,
      Math.round(
        Number(totalSeconds) || 0
      )
    );

  const hours =
    Math.floor(
      safeSeconds / 3600
    );

  const minutes =
    Math.floor(
      (safeSeconds % 3600) / 60
    );

  const secondsPart =
    safeSeconds % 60;

  const parts = [];

  if (hours > 0) {
    parts.push(
      `${hours}시간`
    );
  }

  if (
    minutes > 0 ||
    hours > 0
  ) {
    parts.push(
      `${minutes}분`
    );
  }

  parts.push(
    `${secondsPart}초`
  );

  return parts.join(' ');
}

function formatFreeRunTripVoicePace(
  durationSeconds,
  distanceMeters
) {
  const safeDistance =
    Math.max(
      0,
      Number(distanceMeters) || 0
    );

  const safeDuration =
    Math.max(
      0,
      Number(durationSeconds) || 0
    );

  if (
    safeDistance <= 0 ||
    safeDuration <= 0
  ) {
    return '';
  }

  const paceSeconds =
    safeDuration /
    (safeDistance / 1000);

  const minutes =
    Math.floor(
      paceSeconds / 60
    );

  const secondsPart =
    Math.round(
      paceSeconds % 60
    );

  return (
    `${minutes}분 ` +
    `${secondsPart}초`
  );
}

function resetRunningVoiceGuidance() {
  nextRunningVoiceDistanceMeters =
    1000;
}

function announceRunningStart() {
  speakFreeRunTripVoice(
    '러닝을 시작합니다.',
    {
      key: 'running-start-voice',
      interrupt: true
    }
  );
}

function announceRunningDistanceMilestones(
  previousDistanceMeters,
  currentDistanceMeters
) {
  const previousDistance =
    Math.max(
      0,
      Number(
        previousDistanceMeters
      ) || 0
    );

  const currentDistance =
    Math.max(
      0,
      Number(
        currentDistanceMeters
      ) || 0
    );

  while (
    currentDistance >=
    nextRunningVoiceDistanceMeters
  ) {
    if (
      previousDistance <
      nextRunningVoiceDistanceMeters
    ) {
      const kilometer =
        Math.round(
          nextRunningVoiceDistanceMeters /
          1000
        );

      const elapsedText =
        formatFreeRunTripVoiceDuration(
          seconds
        );

      const paceText =
        formatFreeRunTripVoicePace(
          seconds,
          nextRunningVoiceDistanceMeters
        );

      const messageParts = [
        `${kilometer}킬로미터입니다.`,
        `경과 시간 ${elapsedText}.`
      ];

      if (paceText) {
        messageParts.push(
          `평균 페이스는 킬로미터당 ${paceText}입니다.`
        );
      }

      const runningVoiceMessage =
        messageParts.join(' ');

      console.log(
        'FreeRunTrip 일반 러닝 km 안내:',
        {
          kilometer: kilometer,
          elapsedSeconds: seconds,
          elapsedText: elapsedText,
          averagePaceText: paceText,
          message: runningVoiceMessage
        }
      );

      /*
        일반 러닝 km 안내는 브라우저 speechSynthesis를
        거치지 않고 Typecast 서버 TTS만 호출한다.
      */
      requestRunningDynamicVoice(
        runningVoiceMessage
      );
    }

    nextRunningVoiceDistanceMeters +=
      1000;
  }
}

function announceRunTripStart() {
  speakFreeRunTripVoice(
    '런트립을 시작합니다.',
    {
      key: 'runtrip-start-voice',
      interrupt: true
    }
  );
}

async function announceRunTripWaypointArrival(number) {
  // 이전 안내를 취소하고 도착 음성에 우선권을 준다.
  runTripRouteVoiceController.suspend('waypoint-arrival');
  cancelFreeRunTripVoiceGuidance();

  const token = {};
  runTripArrivalVoiceToken = token;

  const waypointNumber =
    Math.max(1, Number(number) || 1);

  try {
    await playFreeRunTripRegisteredAudioAndWait(
      `runtrip-waypoint-${waypointNumber}-voice`,
      {
        timeoutMs: 15000
      }
    );
  } finally {
    // 다른 도착 음성으로 교체되거나 취소됐다면 재개하지 않는다.
    if (runTripArrivalVoiceToken === token) {
      runTripArrivalVoiceToken = null;

      // 최신 위치와 현재 안내 단계로 내비게이션을 재평가한다.
      if (
        isRunTripFollowing &&
        !isRunTripPaused &&
        runTripLastValidPosition
      ) {
        updateRunTripNavigationGuidance(
          runTripLastValidPosition.latitude,
          runTripLastValidPosition.longitude
        );
      }
    }
  }
}

function waitFreeRunTripVoiceGap(milliseconds) {
  return new Promise(function (resolve) {
    setTimeout(
      resolve,
      Math.max(0, Number(milliseconds) || 0)
    );
  });
}

function playFreeRunTripRegisteredAudioAndWait(
  key,
  options = {}
) {
  const safeKey =
    String(key || '').trim();

  const audioUrl =
    freeRunTripVoiceAudioRegistry[
      safeKey
    ];

  if (!audioUrl) {
    console.warn(
      'FreeRunTrip 고정 MP3가 등록되지 않았습니다:',
      safeKey
    );

    return Promise.resolve(false);
  }

  return new Promise(function (resolve) {
    let finished = false;
    let timeoutId = null;

    const finish = function (success) {
      if (finished) {
        return;
      }

            finished = true;

      if (
        freeRunTripRegisteredVoiceCancel === cancelWait
      ) {
        freeRunTripRegisteredVoiceCancel = null;
      }

      freeRunTripSharedAudioPlayer.removeEventListener(
        'ended',
        handleEnded
      );

      freeRunTripSharedAudioPlayer.removeEventListener(
        'error',
        handleError
      );

      if (timeoutId !== null) {
        clearTimeout(timeoutId);
        timeoutId = null;
      }

      resolve(success);
    };

        const cancelWait = function () {
      finish(false);
    };

    freeRunTripRegisteredVoiceCancel = cancelWait;

    const handleEnded = function () {
      finish(true);
    };

    const handleError = function () {
      console.warn(
        'FreeRunTrip 고정 MP3 재생 오류:',
        safeKey
      );

      finish(false);
    };

    try {
      freeRunTripSharedAudioPlayer.addEventListener(
        'ended',
        handleEnded
      );

      freeRunTripSharedAudioPlayer.addEventListener(
        'error',
        handleError
      );

      freeRunTripSharedAudioPlayer.pause();
      freeRunTripSharedAudioPlayer.currentTime = 0;
      freeRunTripSharedAudioPlayer.src =
        audioUrl;

      freeRunTripActiveVoiceAudio =
        freeRunTripSharedAudioPlayer;

      const playPromise =
        freeRunTripSharedAudioPlayer.play();

      freeRunTripVoiceUnlocked = true;

      if (
        playPromise &&
        typeof playPromise.catch ===
          'function'
      ) {
        playPromise.catch(
          function (error) {
            console.warn(
              'FreeRunTrip 고정 MP3 재생 실패:',
              safeKey,
              error
            );

            finish(false);
          }
        );
      }

      timeoutId = setTimeout(
        function () {
          console.warn(
            'FreeRunTrip 고정 MP3 재생 대기 시간 초과:',
            safeKey
          );

          finish(false);
        },
        Math.max(
          3000,
          Number(options.timeoutMs) || 15000
        )
      );
    } catch (error) {
      console.warn(
        'FreeRunTrip 고정 MP3 재생 예외:',
        safeKey,
        error
      );

      finish(false);
    }
  });
}

async function playFreeRunTripRegisteredAudioSequence(
  keys,
  options = {}
) {
  const safeKeys = Array.isArray(keys)
    ? keys
        .map(function (key) {
          return String(key || '').trim();
        })
        .filter(Boolean)
    : [];

  if (safeKeys.length === 0) {
    return false;
  }

  /*
    종료 안내는 모두 고정 MP3로 재생한다.
    Typecast 서버 TTS와 완전히 분리하고,
    각 MP3의 실제 ended 이후에 짧은 간격을 둔 다음
    다음 MP3를 같은 Audio 객체로 재생한다.
  */
  cancelFreeRunTripVoiceGuidance();

  const gapMs =
    Math.max(
      0,
      Number(options.gapMs) || 300
    );

  for (
    let index = 0;
    index < safeKeys.length;
    index++
  ) {
    const key = safeKeys[index];

    const played =
      await playFreeRunTripRegisteredAudioAndWait(
        key,
        {
          timeoutMs: 15000
        }
      );

    if (!played) {
      console.warn(
        'FreeRunTrip 고정 종료 음성 시퀀스 중단:',
        key
      );

      return false;
    }

    if (index < safeKeys.length - 1) {
      await waitFreeRunTripVoiceGap(
        gapMs
      );
    }
  }

  return true;
}

function announceRunningEnd() {
  return playFreeRunTripRegisteredAudioSequence(
    [
      'running-end-voice',
      'running-end-mood-voice'
    ],
    {
      gapMs: 100
    }
  );
}

function announceRunTripEnd() {
  return playFreeRunTripRegisteredAudioSequence(
    [
      'runtrip-end-voice',
      'running-end-mood-voice'
    ],
    {
      gapMs: 100
    }
  );
}

function announceRunTripDestinationArrival() {
  speakFreeRunTripVoice(
    '최종 목적지에 도착했습니다.',
    {
      key: 'runtrip-destination-voice',
      interrupt: true
    }
  );
}

function announceRunTripDestinationThenEnd() {
  return playFreeRunTripRegisteredAudioSequence(
    [
      'runtrip-destination-voice',
      'runtrip-end-voice',
      'running-end-mood-voice'
    ],
    {
      gapMs: 100
    }
  );
}

/*
  FreeRunTrip 고정 문장 음성 MP3 등록.
  해당 파일이 assets/audio에 있으면 MP3가 우선 재생되고,
  파일을 등록하지 않거나 재생할 수 없는 동적 문장은 TTS를 사용한다.

  필요한 고정 문장 파일명:
  - running-start-voice.mp3       : 러닝을 시작합니다.
  - runtrip-start-voice.mp3       : 런트립을 시작합니다.
  - runtrip-waypoint-1-voice.mp3  : 첫 번째 경유지에 도착했습니다.
  - runtrip-waypoint-2-voice.mp3  : 두 번째 경유지에 도착했습니다.
  - runtrip-waypoint-3-voice.mp3  : 세 번째 경유지에 도착했습니다.
  - runtrip-destination-voice.mp3 : 최종 목적지에 도착했습니다.
  - running-end-voice.mp3         : 러닝을 종료합니다.
  - running-end-mood-voice.mp3    : 이번 러닝은 어떤 순간이었나요?
  - runtrip-end-voice.mp3         : 런트립을 종료합니다.
  - runtrip-end-mood-voice.mp3    : 이번 런트립은 즐거우셨나요?
*/
registerFreeRunTripVoiceAudio(
  'running-start-voice',
  './assets/audio/running-start-voice.mp3'
);

registerFreeRunTripVoiceAudio(
  'runtrip-start-voice',
  './assets/audio/runtrip-start-voice.mp3'
);

registerFreeRunTripVoiceAudio(
  'runtrip-waypoint-1-voice',
  './assets/audio/runtrip-waypoint-1-voice.mp3'
);

registerFreeRunTripVoiceAudio(
  'runtrip-waypoint-2-voice',
  './assets/audio/runtrip-waypoint-2-voice.mp3'
);

registerFreeRunTripVoiceAudio(
  'runtrip-waypoint-3-voice',
  './assets/audio/runtrip-waypoint-3-voice.mp3'
);

registerFreeRunTripVoiceAudio(
  'runtrip-destination-voice',
  './assets/audio/runtrip-destination-voice.mp3'
);

registerFreeRunTripVoiceAudio(
  'running-end-voice',
  './assets/audio/running-end-voice.mp3'
);

registerFreeRunTripVoiceAudio(
  'running-end-mood-voice',
  './assets/audio/running-end-mood-voice.mp3'
);

registerFreeRunTripVoiceAudio(
  'runtrip-end-voice',
  './assets/audio/runtrip-end-voice.mp3'
);

registerFreeRunTripVoiceAudio(
  'runtrip-end-mood-voice',
  './assets/audio/runtrip-end-mood-voice.mp3'
);

/*
  ElevenLabs 등으로 만든 고정 음성 파일을 나중에 연결할 때:
  registerFreeRunTripVoiceAudio(
    'runtrip-destination-voice',
    './assets/audio/runtrip-destination-voice.mp3'
  );
  처럼 key와 파일 경로만 등록하면 TTS보다 우선 재생된다.
*/
window.FreeRunTripVoiceGuidance = {
  prepare:
    prepareFreeRunTripVoiceGuidance,

  unlock:
    unlockFreeRunTripVoiceGuidance,

  speak:
    speakFreeRunTripVoice,

  cancel:
    cancelFreeRunTripVoiceGuidance,

  registerAudio:
    registerFreeRunTripVoiceAudio,

  playAudioNow:
    playFreeRunTripRegisteredAudioNow,

  queueAudio:
    queueFreeRunTripVoiceAudio
};

function compressRunPhoto(file) {
  return new Promise(function (resolve, reject) {
    const reader = new FileReader();

    reader.onload = function (event) {
      const image = new Image();

      image.onload = function () {
        const maxSize = 960;
        let width = image.width;
        let height = image.height;

        if (width > maxSize || height > maxSize) {
          if (width > height) {
            height = Math.round(height * (maxSize / width));
            width = maxSize;
          } else {
            width = Math.round(width * (maxSize / height));
            height = maxSize;
          }
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;

        const context = canvas.getContext('2d');
        context.drawImage(image, 0, 0, width, height);

        resolve(canvas.toDataURL('image/jpeg', 0.72));
      };

      image.onerror = function () {
        reject(new Error('이미지를 불러오지 못했습니다.'));
      };

      image.src = event.target.result;
    };

    reader.onerror = function () {
      reject(new Error('사진 파일을 읽지 못했습니다.'));
    };

    reader.readAsDataURL(file);
  });
}

function resetRunMemoryInputs() {
  pendingRunPhoto = '';

  if (runPhotoInput) {
    runPhotoInput.value = '';
  }

  if (runMemoInput) {
    runMemoInput.value = '';
  }

  if (runMemoCount) {
    runMemoCount.textContent = '0';
  }

  if (runPhotoFileName) {
    runPhotoFileName.textContent =
      '사진을 선택하면 기록에 함께 저장됩니다.';
  }
}

function calculateDistance(lat1, lon1, lat2, lon2) {
  const R = 6371000;

  const toRad = function (value) {
    return value * Math.PI / 180;
  };

  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return R * c;
}
function getSmoothedPosition(
  latitude,
  longitude,
  accuracy
) {
  recentPositions.push({
    latitude: latitude,
    longitude: longitude,
    accuracy: Math.max(1, Number(accuracy) || MAX_ACCURACY)
  });

  if (recentPositions.length > SMOOTHING_COUNT) {
    recentPositions.shift();
  }

  let weightedLatitudeSum = 0;
  let weightedLongitudeSum = 0;
  let totalWeight = 0;

  recentPositions.forEach(function (position) {
    /* 정확도가 좋은 좌표에 더 큰 비중을 주어
       단순 평균보다 GPS 흔들림을 줄인다. */
    const weight = 1 / position.accuracy;

    weightedLatitudeSum +=
      position.latitude * weight;

    weightedLongitudeSum +=
      position.longitude * weight;

    totalWeight += weight;
  });

  return {
    latitude:
      weightedLatitudeSum / totalWeight,

    longitude:
      weightedLongitudeSum / totalWeight
  };
}

function getMinimumAcceptedDistance(accuracy, previousAccuracy) {
  const currentAccuracy = Math.max(1, Number(accuracy) || MAX_ACCURACY);
  const priorAccuracy = Math.max(1, Number(previousAccuracy) || currentAccuracy);
  const combinedAccuracy = (currentAccuracy + priorAccuracy) / 2;

  return Math.min(
    14,
    Math.max(
      MIN_DISTANCE,
      combinedAccuracy * GPS_ACCURACY_DISTANCE_RATIO
    )
  );
}

function addGpsDiagnostic(targetLog, entry) {
  targetLog.push({
    time: new Date().toISOString(),
    ...entry
  });

  if (targetLog.length > GPS_DIAGNOSTIC_LOG_LIMIT) {
    targetLog.splice(0, targetLog.length - GPS_DIAGNOSTIC_LOG_LIMIT);
  }
}

window.getFreeRunTripGpsDiagnostics = function () {
  return {
    running: runningGpsDiagnosticLog.slice(),
    runTrip: runTripGpsDiagnosticLog.slice()
  };
};

window.getFreeRunTripRecordDiagnostics = function (recordId) {
  const targetId = Number(recordId);
  const record = runRecords.find(function (item) {
    return Number(item.id) === targetId;
  });

  if (!record) {
    return null;
  }

  return {
    recordId: Number(record.id),
    activityType: getRecordActivityType(record),
    gpsDiagnostics: Array.isArray(record.gpsDiagnostics)
      ? record.gpsDiagnostics.slice()
      : []
  };
};

function isGpsSampleTooSoon(previousTimestamp, currentTimestamp) {
  if (
    !Number.isFinite(previousTimestamp) ||
    !Number.isFinite(currentTimestamp)
  ) {
    return false;
  }

  return (currentTimestamp - previousTimestamp) < GPS_MIN_SAMPLE_INTERVAL_MS;
}

function isImplausibleRunningJump(
  distanceMeters,
  previousTimestamp,
  currentTimestamp
) {
  if (
    !Number.isFinite(previousTimestamp) ||
    !Number.isFinite(currentTimestamp) ||
    currentTimestamp <= previousTimestamp
  ) {
    return false;
  }

  const elapsedSeconds = Math.max(
    1,
    (currentTimestamp - previousTimestamp) / 1000
  );

  const speedMetersPerSecond =
    distanceMeters / elapsedSeconds;

  return (
    speedMetersPerSecond >
    MAX_RUNNING_SPEED_METERS_PER_SECOND
  );
}
function getGpsSampleTiming(previousTimestamp, currentTimestamp) {
  if (
    !Number.isFinite(previousTimestamp) ||
    !Number.isFinite(currentTimestamp) ||
    currentTimestamp <= previousTimestamp
  ) {
    return {
      elapsedMs: null,
      elapsedSeconds: null
    };
  }

  const elapsedMs = currentTimestamp - previousTimestamp;

  return {
    elapsedMs: elapsedMs,
    elapsedSeconds: elapsedMs / 1000
  };
}

function getGpsSpeedMetersPerSecond(
  distanceMeters,
  previousTimestamp,
  currentTimestamp
) {
  const timing = getGpsSampleTiming(
    previousTimestamp,
    currentTimestamp
  );

  if (!timing.elapsedSeconds || timing.elapsedSeconds <= 0) {
    return null;
  }

  return distanceMeters / timing.elapsedSeconds;
}

function getAltitudeData(position) {
  const rawAltitude = position?.coords?.altitude;
  const rawAltitudeAccuracy = position?.coords?.altitudeAccuracy;

  const altitude =
    rawAltitude === null || rawAltitude === undefined
      ? null
      : Number(rawAltitude);

  const altitudeAccuracy =
    rawAltitudeAccuracy === null || rawAltitudeAccuracy === undefined
      ? null
      : Number(rawAltitudeAccuracy);

  return {
    altitude:
      Number.isFinite(altitude)
        ? altitude
        : null,
    altitudeAccuracy:
      Number.isFinite(altitudeAccuracy)
        ? altitudeAccuracy
        : null
  };
}

function addAltitudeSample(targetSamples, altitude, altitudeAccuracy) {
  if (!Number.isFinite(altitude)) {
    return null;
  }

  if (
    Number.isFinite(altitudeAccuracy) &&
    altitudeAccuracy > MAX_ALTITUDE_ACCURACY
  ) {
    return null;
  }

  targetSamples.push({
    altitude: altitude,
    accuracy: Math.max(
      1,
      Number.isFinite(altitudeAccuracy)
        ? altitudeAccuracy
        : MAX_ALTITUDE_ACCURACY
    )
  });

  if (targetSamples.length > ELEVATION_SMOOTHING_COUNT) {
    targetSamples.shift();
  }

  let weightedAltitude = 0;
  let totalWeight = 0;

  targetSamples.forEach(function (sample) {
    const weight = 1 / sample.accuracy;
    weightedAltitude += sample.altitude * weight;
    totalWeight += weight;
  });

  if (totalWeight <= 0) {
    return null;
  }

  return weightedAltitude / totalWeight;
}

function updateElevationAccumulator(
  smoothedAltitude,
  state
) {
  if (!Number.isFinite(smoothedAltitude)) {
    return state;
  }

  if (!Number.isFinite(state.referenceAltitude)) {
    state.referenceAltitude = smoothedAltitude;
    state.lastAltitude = smoothedAltitude;
    return state;
  }

  const delta = smoothedAltitude - state.referenceAltitude;

  if (delta >= ELEVATION_CHANGE_THRESHOLD_METERS) {
    state.gain += delta;
    state.referenceAltitude = smoothedAltitude;
  } else if (delta <= -ELEVATION_CHANGE_THRESHOLD_METERS) {
    state.loss += Math.abs(delta);
    state.referenceAltitude = smoothedAltitude;
  }

  state.lastAltitude = smoothedAltitude;
  return state;
}

function updateRunningElevation(position) {
  const altitudeData = getAltitudeData(position);

  const smoothedAltitude = addAltitudeSample(
    recentAltitudeSamples,
    altitudeData.altitude,
    altitudeData.altitudeAccuracy
  );

  if (!Number.isFinite(smoothedAltitude)) {
    runningElevationGain.textContent =
      `${Math.round(totalElevationGain)} m`;

    return null;
  }

  const state = updateElevationAccumulator(
    smoothedAltitude,
    {
      referenceAltitude: elevationReferenceAltitude,
      lastAltitude: lastValidAltitude,
      gain: totalElevationGain,
      loss: totalElevationLoss
    }
  );

  elevationReferenceAltitude = state.referenceAltitude;
  lastValidAltitude = state.lastAltitude;
  totalElevationGain = state.gain;
  totalElevationLoss = state.loss;
  currentSmoothedAltitude = smoothedAltitude;

  if (!Number.isFinite(splitStartAltitude)) {
    splitStartAltitude = smoothedAltitude;
  }

  runningElevationGain.textContent =
    `${Math.round(totalElevationGain)} m`;

  return smoothedAltitude;
}

function interpolateAltitude(
  startAltitude,
  endAltitude,
  progress
) {
  if (
    !Number.isFinite(startAltitude) ||
    !Number.isFinite(endAltitude)
  ) {
    return null;
  }

  const safeProgress = Math.max(0, Math.min(1, Number(progress) || 0));

  return (
    startAltitude +
    (endAltitude - startAltitude) * safeProgress
  );
}

function getEmotionalPaceLabel() {
  return selectedPaceMood;
}
function formatDurationFromSeconds(totalSeconds) {
  const safeSeconds = Math.max(0, Math.round(totalSeconds));
  const minutes = String(Math.floor(safeSeconds / 60)).padStart(2, '0');
  const secondsPart = String(safeSeconds % 60).padStart(2, '0');

  return `${minutes}:${secondsPart}`;
}

function formatPaceFromSeconds(durationSeconds, distanceMeters) {
  if (!distanceMeters || distanceMeters <= 0) {
    return `--'--"`;
  }

  const paceSeconds = durationSeconds / (distanceMeters / 1000);
  const paceMinutes = Math.floor(paceSeconds / 60);
  const paceRemainingSeconds = Math.floor(paceSeconds % 60);

  return `${paceMinutes}'${String(paceRemainingSeconds).padStart(2, '0')}"`;
}

function addCompletedSplits(
  previousDistance,
  segmentDistance,
  previousElapsedSeconds,
  currentElapsedSeconds,
  previousAltitude,
  currentAltitude
) {
  if (segmentDistance <= 0) {
    return;
  }

  const currentDistance = previousDistance + segmentDistance;

  while (currentDistance >= nextSplitDistanceMeters) {
    const progressToSplit =
      (nextSplitDistanceMeters - previousDistance) / segmentDistance;

    const splitEndElapsedSeconds =
      previousElapsedSeconds +
      (currentElapsedSeconds - previousElapsedSeconds) * progressToSplit;

    const splitDurationSeconds =
      splitEndElapsedSeconds - splitStartElapsedSeconds;

    const splitEndAltitude = interpolateAltitude(
      previousAltitude,
      currentAltitude,
      progressToSplit
    );

    const elevationChange =
      Number.isFinite(splitStartAltitude) &&
      Number.isFinite(splitEndAltitude)
        ? splitEndAltitude - splitStartAltitude
        : null;

    splitRecords.push({
      index: splitRecords.length + 1,
      distanceMeters: 1000,
      durationSeconds: Math.round(splitDurationSeconds),
      duration: formatDurationFromSeconds(splitDurationSeconds),
      pace: formatPaceFromSeconds(splitDurationSeconds, 1000),
      elevationChange:
        Number.isFinite(elevationChange)
          ? Math.round(elevationChange)
          : null
    });

    splitStartElapsedSeconds = splitEndElapsedSeconds;

    if (Number.isFinite(splitEndAltitude)) {
      splitStartAltitude = splitEndAltitude;
    }

    nextSplitDistanceMeters += 1000;
  }
}

function getSplitsForSave() {
  const savedSplits = splitRecords.map(function (split) {
    return { ...split };
  });

  const completedDistanceMeters = nextSplitDistanceMeters - 1000;
  const remainingDistanceMeters = totalDistance - completedDistanceMeters;

  if (remainingDistanceMeters >= 10) {
    const finalSplitDurationSeconds =
      seconds - splitStartElapsedSeconds;

    const finalElevationChange =
      Number.isFinite(splitStartAltitude) &&
      Number.isFinite(currentSmoothedAltitude)
        ? currentSmoothedAltitude - splitStartAltitude
        : null;

    savedSplits.push({
      index: savedSplits.length + 1,
      distanceMeters: Math.round(remainingDistanceMeters),
      durationSeconds: Math.round(finalSplitDurationSeconds),
      duration: formatDurationFromSeconds(finalSplitDurationSeconds),
      pace: formatPaceFromSeconds(
        finalSplitDurationSeconds,
        remainingDistanceMeters
      ),
      elevationChange:
        Number.isFinite(finalElevationChange)
          ? Math.round(finalElevationChange)
          : null
    });
  }

  return savedSplits;
}

function renderDetailSplits(record) {
  const splits = Array.isArray(record.splits) ? record.splits : [];

  if (splits.length === 0) {
    detailSplits.classList.add('hidden');
    detailSplitsList.innerHTML = '';
    return;
  }

  detailSplits.classList.remove('hidden');

  detailSplitsList.innerHTML = splits
    .map(function (split) {
      const isFullKilometer = split.distanceMeters >= 995;

      const label = isFullKilometer
        ? `${split.index}km`
        : `마지막 ${(split.distanceMeters / 1000).toFixed(2)}km`;

      const elevationChange = Number(split.elevationChange);
      const elevationText = Number.isFinite(elevationChange)
        ? `${elevationChange > 0 ? '+' : ''}${Math.round(elevationChange)}m`
        : '--';

      return `
        <div class="split-row">
          <span class="split-label">${label}</span>
          <span class="split-duration">${split.duration}</span>
          <strong class="split-pace">${split.pace}</strong>
          <span class="split-elevation">${elevationText}</span>
        </div>
      `;
    })
    .join('');
}
function createRunMarkerIcon(label, className) {
  return L.divIcon({
    className: `run-marker ${className}`,
    html: `<div>${label}</div>`,
    iconSize: [64, 28],
    iconAnchor: [32, 14]
  });
}
function createRunTripDetailMarkerIcon(
  label,
  type
) {
  return L.divIcon({
    className:
      `runtrip-preview-marker ${type}`,

    html: `
      <div class="runtrip-preview-marker-body">
        <span>
          ${escapePlaceSearchText(label)}
        </span>
      </div>

      <div
        class="runtrip-preview-marker-tip"
      ></div>
    `,

    iconSize: [42, 50],
    iconAnchor: [21, 48]
  });
}
function clearDetailRouteDecorations() {
  if (detailStartMarker) {
    detailMap.removeLayer(
      detailStartMarker
    );

    detailStartMarker = null;
  }

  if (detailFinishMarker) {
    detailMap.removeLayer(
      detailFinishMarker
    );

    detailFinishMarker = null;
  }

  detailWaypointMarkers.forEach(
    function (marker) {
      detailMap.removeLayer(marker);
    }
  );

  detailWaypointMarkers = [];

  detailDirectionMarkers.forEach(
    function (marker) {
      detailMap.removeLayer(marker);
    }
  );

  detailDirectionMarkers = [];
}
function getSavedRunTripPlaceLatLng(
  place
) {
  if (!place) {
    return null;
  }

  const latitude =
    Number(
      place.latitude ??
      place.lat ??
      place.y
    );

  const longitude =
    Number(
      place.longitude ??
      place.lng ??
      place.x
    );

  if (
    !Number.isFinite(latitude) ||
    !Number.isFinite(longitude)
  ) {
    return null;
  }

  return [
    latitude,
    longitude
  ];
}
// STEP 6-5-31-6-4B 일반 러닝 중복 저장 방지
let frtRunSaveTask = null;

function saveRunRecord() {
  if (frtRunSaveTask) return frtRunSaveTask;

  frtRunSaveTask = frtSaveRunningOnce().finally(() => {
    frtRunSaveTask = null;
  });

  return frtRunSaveTask;
}

async function frtSaveRunningOnce() {
  const { owner, epoch } = frtRecordsState;
  const runEndTime = new Date();

  addGpsDiagnostic(runningGpsDiagnosticLog, {
    accepted: true,
    reason: 'record-save',
    displayedDistance: distanceDisplay.textContent,
    savedDistance: (totalDistance / 1000).toFixed(2),
    totalDistanceMeters: Number(totalDistance.toFixed(2)),
    elapsedSeconds: seconds
  });

  const record = {
    id: Date.now(),

    activityType: 'running',

    date: runEndTime.toLocaleDateString(),

    startTime: runStartTime.toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit'
    }),

    endTime: runEndTime.toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit'
    }),

    duration: timer.textContent,

    distance: (totalDistance / 1000).toFixed(2),

    calories: calculateCalories(
      totalDistance
    ),

    pace: paceDisplay.textContent,

    elevationGain: Math.round(totalElevationGain),

    elevationLoss: Math.round(totalElevationLoss),

    gpsDiagnosticSummary: {
      sampleCount: runningGpsDiagnosticLog.length,
      acceptedCount: runningGpsDiagnosticLog.filter(function (entry) {
        return entry.accepted === true;
      }).length,
      rejectedCount: runningGpsDiagnosticLog.filter(function (entry) {
        return entry.accepted === false;
      }).length
    },

    heartRate: null,

    cadence: null,

    gpsAccuracy:
      Number.isFinite(lastRunningGpsAccuracy)
        ? Math.round(lastRunningGpsAccuracy)
        : null,

    emotionalPace: getEmotionalPaceLabel(),

    photo: pendingRunPhoto,

  memo: runMemoInput ? runMemoInput.value.trim() : '',

splits: getSplitsForSave(),

routeCoordinates: routeCoordinates.slice(),

routeSegments: routeSegments
  .filter(function (segment) {
    return Array.isArray(segment) && segment.length >= 2;
  })
  .map(function (segment) {
    return segment.map(function (point) {
      return [point[0], point[1]];
    });
  })
  };

  record.gpsDiagnostics = getGpsDiagnosticsForRecord(
    runningGpsDiagnosticLog
  );

    // STEP 6-5-31-6-4B 일반 러닝 기록 저장
  const persistResult = await frtSaveRecordChange(
    owner,
    epoch,
    records => [record, ...records]
  );

  if (!persistResult.success) {
    console.error(
      '일반 러닝 기록 저장 실패:',
      persistResult.error
    );

    return null;
  }

  if (
    !persistResult.current ||
    frtRecordsState.owner !== owner ||
    frtRecordsState.epoch !== epoch
  ) {
    return null;
  }

  runRecords = persistResult.records;

if (persistResult.compacted) {
  console.warn(
    '저장 공간 확보를 위해 기존 기록의 진단 로그 또는 중복 경로 데이터를 정리했습니다.'
  );
}

renderRunRecords();
renderRecordProfileFeed();
renderMonthlyReport();

console.log(
  '저장된 러닝 기록:',
  record
);

return record;
}
function initializeMapboxDetailRouteLayers() {
  if (
    !mapboxDetailMap ||
    !mapboxDetailMap.isStyleLoaded()
  ) {
    return;
  }

  if (
    !mapboxDetailMap.getSource(
      MAPBOX_DETAIL_PLANNED_ROUTE_SOURCE_ID
    )
  ) {
    mapboxDetailMap.addSource(
      MAPBOX_DETAIL_PLANNED_ROUTE_SOURCE_ID,
      {
        type: 'geojson',

        data: {
          type: 'Feature',
          properties: {},
          geometry: {
            type: 'MultiLineString',
            coordinates: []
          }
        }
      }
    );
  }

  if (
    !mapboxDetailMap.getLayer(
      MAPBOX_DETAIL_PLANNED_ROUTE_LAYER_ID
    )
  ) {
    mapboxDetailMap.addLayer({
      id:
        MAPBOX_DETAIL_PLANNED_ROUTE_LAYER_ID,

      type: 'line',

      source:
        MAPBOX_DETAIL_PLANNED_ROUTE_SOURCE_ID,

      slot: 'top',

      layout: {
        'line-cap': 'round',
        'line-join': 'round'
      },

            paint: {
        'line-color': '#76e4d2',
        'line-width': 6,
        'line-opacity': 0.95
      }
    });
  }

  if (
    !mapboxDetailMap.getSource(
      MAPBOX_DETAIL_ACTUAL_ROUTE_SOURCE_ID
    )
  ) {
    mapboxDetailMap.addSource(
      MAPBOX_DETAIL_ACTUAL_ROUTE_SOURCE_ID,
      {
        type: 'geojson',

        data: {
          type: 'Feature',
          properties: {},
          geometry: {
            type: 'MultiLineString',
            coordinates: []
          }
        }
      }
    );
  }

  if (
    !mapboxDetailMap.getLayer(
      MAPBOX_DETAIL_ACTUAL_ROUTE_LAYER_ID
    )
  ) {
    mapboxDetailMap.addLayer({
      id:
        MAPBOX_DETAIL_ACTUAL_ROUTE_LAYER_ID,

      type: 'line',

      source:
        MAPBOX_DETAIL_ACTUAL_ROUTE_SOURCE_ID,

      slot: 'top',

      layout: {
        'line-cap': 'round',
        'line-join': 'round'
      },

      paint: {
        'line-color': '#76e4d2',
        'line-width': 6,
        'line-opacity': 0.95
      }
    });
  }
    if (
    mapboxDetailMap.getLayer(
      MAPBOX_DETAIL_PLANNED_ROUTE_LAYER_ID
    )
  ) {
    mapboxDetailMap.moveLayer(
      MAPBOX_DETAIL_PLANNED_ROUTE_LAYER_ID
    );
  }

  if (
    mapboxDetailMap.getLayer(
      MAPBOX_DETAIL_ACTUAL_ROUTE_LAYER_ID
    )
  ) {
    mapboxDetailMap.moveLayer(
      MAPBOX_DETAIL_ACTUAL_ROUTE_LAYER_ID
    );
  }
}
function initializeMapboxDetailMap() {
  if (mapboxDetailMap) {
    return mapboxDetailMap;
  }

  if (!mapboxDetailMapElement) {
  return null;
  }

  mapboxgl.accessToken =
    FREERUNTRIP_MAPBOX_ACCESS_TOKEN;

  mapboxDetailMap =
    new mapboxgl.Map({
      container:
        mapboxDetailMapElement,

      style:
        FREERUNTRIP_MAPBOX_STYLE_URL,

      center: [
        126.9780,
        37.5665
      ],

      zoom: 13,

      pitch: 0,
      bearing: 0,
      interactive: false,

      attributionControl: true
    });

  mapboxDetailMap.on(
    'load',
    function () {

      initializeMapboxDetailRouteLayers();
    }
  );

  mapboxDetailMap.on(
    'error',
    function (event) {
      console.error(
        'FreeRunTrip Mapbox 기록 상세 지도 오류:',
        event.error || event
      );
    }
  );

  return mapboxDetailMap;
}
function clearMapboxDetailMarkers() {
  mapboxDetailMarkers.forEach(
    function (marker) {
      marker.remove();
    }
  );

  mapboxDetailMarkers = [];
}

function createMapboxDetailMarker(
  label,
  type,
  latLng,
  horizontalOffset = 0
) {
  if (
    !mapboxDetailMap ||
    !Array.isArray(latLng) ||
    latLng.length < 2
  ) {
    return null;
  }

  const latitude =
    Number(latLng[0]);

  const longitude =
    Number(latLng[1]);

  if (
    !Number.isFinite(latitude) ||
    !Number.isFinite(longitude)
  ) {
    return null;
  }

  const markerElement =
    document.createElement('div');

  if (
    type === 'start' ||
    type === 'waypoint' ||
    type === 'destination'
  ) {
    markerElement.className =
      `runtrip-preview-marker ${type}`;

    markerElement.innerHTML = `
      <div class="runtrip-preview-marker-body">
        <span>
          ${escapePlaceSearchText(label)}
        </span>
      </div>

      <div
        class="runtrip-preview-marker-tip"
      ></div>
    `;
  } else {
    markerElement.className =
      `run-marker ${type}`;

    markerElement.innerHTML = `
      <div>
        ${escapePlaceSearchText(label)}
      </div>
    `;
  }

  const marker =
    new mapboxgl.Marker({
      element: markerElement,
      anchor:
        type === 'start' ||
        type === 'waypoint' ||
        type === 'destination'
          ? 'bottom'
          : 'center',

      offset: [
        Number(horizontalOffset || 0),
        0
      ]
    })
      .setLngLat([
        longitude,
        latitude
      ])
      .addTo(mapboxDetailMap);

  mapboxDetailMarkers.push(marker);

  return marker;
}

function convertDetailSegmentsToMapbox(
  segments
) {
  if (!Array.isArray(segments)) {
    return [];
  }

  return segments
    .map(function (segment) {
      if (!Array.isArray(segment)) {
        return [];
      }

      return segment
        .filter(function (point) {
          return (
            Array.isArray(point) &&
            point.length >= 2 &&
            Number.isFinite(
              Number(point[0])
            ) &&
            Number.isFinite(
              Number(point[1])
            )
          );
        })
        .map(function (point) {
          return [
            Number(point[1]),
            Number(point[0])
          ];
        });
    })
    .filter(function (segment) {
      return segment.length >= 2;
    });
}

function updateMapboxDetailRoutes(
  record,
  routeData
) {
  if (
    !mapboxDetailMap ||
    !mapboxDetailMap.isStyleLoaded()
  ) {
    return;
  }

  initializeMapboxDetailRouteLayers();

  const plannedSource =
    mapboxDetailMap.getSource(
      MAPBOX_DETAIL_PLANNED_ROUTE_SOURCE_ID
    );

  const actualSource =
    mapboxDetailMap.getSource(
      MAPBOX_DETAIL_ACTUAL_ROUTE_SOURCE_ID
    );

  const plannedSegments =
    convertDetailSegmentsToMapbox(
      routeData.plannedSegments
    );

  const actualSegments =
    convertDetailSegmentsToMapbox(
      routeData.actualSegments
    );

  if (plannedSource) {
    plannedSource.setData({
      type: 'Feature',
      properties: {},
      geometry: {
        type: 'MultiLineString',
        coordinates:
          plannedSegments
      }
    });
  }

  if (actualSource) {
    actualSource.setData({
      type: 'Feature',
      properties: {},
      geometry: {
        type: 'MultiLineString',
        coordinates:
          actualSegments
      }
    });
  }

  if (
    mapboxDetailMap.getLayer(
      MAPBOX_DETAIL_ACTUAL_ROUTE_LAYER_ID
    )
  ) {
    mapboxDetailMap.setPaintProperty(
      MAPBOX_DETAIL_ACTUAL_ROUTE_LAYER_ID,
      'line-color',
      routeData.isRunTrip
        ? '#76e4d2'
        : '#facc15'
    );
  }
}
function getDetailRouteData(record) {
  const isRunTrip =
    getRecordActivityType(record) ===
    'runtrip';

  const actualDistanceKm =
    Number(record.distance) || 0;

  const hasMeasuredRunTripDistance =
    !isRunTrip ||
    actualDistanceKm >= 0.01;

  const savedSegments =
    Array.isArray(record.routeSegments)
      ? record.routeSegments.filter(
          function (segment) {
            return (
              Array.isArray(segment) &&
              segment.length > 0
            );
          }
        )
      : [];

  const savedCoordinates =
    Array.isArray(record.routeCoordinates)
      ? record.routeCoordinates
      : [];

  const plannedCoordinates =
    Array.isArray(
      record.plannedRouteCoordinates
    )
      ? record.plannedRouteCoordinates
      : [];

  let actualSegments = [];
  let plannedSegments = [];

  if (
    hasMeasuredRunTripDistance &&
    savedSegments.length > 0
  ) {
    actualSegments =
      savedSegments;
  } else if (
    hasMeasuredRunTripDistance &&
    savedCoordinates.length > 0
  ) {
    actualSegments = [
      savedCoordinates
    ];
  }

  if (
    isRunTrip &&
    plannedCoordinates.length > 0
  ) {
    plannedSegments = [
      plannedCoordinates
    ];
  }

  /*
    과거 RunTrip 기록은 실제 이동 거리가 없고
    예정 경로가 routeCoordinates 또는
    routeSegments에 저장되어 있을 수 있다.
  */
  if (
    isRunTrip &&
    !hasMeasuredRunTripDistance &&
    plannedSegments.length === 0
  ) {
    if (savedSegments.length > 0) {
      plannedSegments =
        savedSegments;
    } else if (
      savedCoordinates.length > 0
    ) {
      plannedSegments = [
        savedCoordinates
      ];
    }
  }

  return {
    isRunTrip: isRunTrip,
    actualSegments: actualSegments,
    plannedSegments: plannedSegments,
    hasActual:
      actualSegments.length > 0,
    hasPlanned:
      plannedSegments.length > 0
  };
}
function showMapboxDetailMap(record) {
  const routeData =
    getDetailRouteData(record);

  if (
    !routeData.hasActual &&
    !routeData.hasPlanned
  ) {
    return;
  }

  const detailMapInstance =
    initializeMapboxDetailMap();

  if (!detailMapInstance) {
    return;
  }

  const renderMapboxDetail =
    function () {
      mapboxDetailMap.resize();

      clearMapboxDetailMarkers();

      updateMapboxDetailRoutes(
        record,
        routeData
      );

      const allPoints = [];

      routeData.plannedSegments.forEach(
        function (segment) {
          segment.forEach(
            function (point) {
              if (
                Array.isArray(point) &&
                point.length >= 2
              ) {
                allPoints.push(point);
              }
            }
          );
        }
      );

      routeData.actualSegments.forEach(
        function (segment) {
          segment.forEach(
            function (point) {
              if (
                Array.isArray(point) &&
                point.length >= 2
              ) {
                allPoints.push(point);
              }
            }
          );
        }
      );

      const markerSegments =
        routeData.hasActual
          ? routeData.actualSegments
          : routeData.plannedSegments;

      if (
        !Array.isArray(markerSegments) ||
        markerSegments.length === 0
      ) {
        return;
      }

      const firstSegment =
        markerSegments[0];

      const lastSegment =
        markerSegments[
          markerSegments.length - 1
        ];

      if (
        !Array.isArray(firstSegment) ||
        firstSegment.length === 0 ||
        !Array.isArray(lastSegment) ||
        lastSegment.length === 0
      ) {
        return;
      }

      const routeStartPoint =
        firstSegment[0];

      const routeFinishPoint =
        lastSegment[
          lastSegment.length - 1
        ];

      if (routeData.isRunTrip) {
        const savedOriginPoint =
          getSavedRunTripPlaceLatLng(
            record.originPlace
          );

        const savedDestinationPoint =
          getSavedRunTripPlaceLatLng(
            record.destinationPlace
          );

        const startPoint =
          savedOriginPoint ||
          routeStartPoint;

        const finishPoint =
          savedDestinationPoint ||
          routeFinishPoint;

        const isReturnToStartRecord =
          record.returnToStart === true &&
          isSameRunTripLatLng(
            startPoint,
            finishPoint
          );

        createMapboxDetailMarker(
          'S',
          'start',
          startPoint,
          isReturnToStartRecord ? -19 : 0
        );

        const waypointPlaces =
          Array.isArray(
            record.waypointPlaces
          )
            ? record.waypointPlaces
            : [];

        waypointPlaces.forEach(
          function (waypoint, index) {
            const waypointPoint =
              getSavedRunTripPlaceLatLng(
                waypoint
              );

            if (!waypointPoint) {
              return;
            }

            createMapboxDetailMarker(
              String(index + 1),
              'waypoint',
              waypointPoint
            );

            allPoints.push(
              waypointPoint
            );
          }
        );

        createMapboxDetailMarker(
          'D',
          'destination',
          finishPoint,
          isReturnToStartRecord ? 19 : 0
        );

        allPoints.push(
          startPoint,
          finishPoint
        );
      } else {
        createMapboxDetailMarker(
          'START',
          'running-start-marker',
          routeStartPoint
        );

        createMapboxDetailMarker(
          'FINISH',
          'running-finish-marker',
          routeFinishPoint
        );
      }

      if (allPoints.length === 0) {
        return;
      }

      const bounds =
        new mapboxgl.LngLatBounds();

      allPoints.forEach(
        function (point) {
          if (
            !Array.isArray(point) ||
            point.length < 2
          ) {
            return;
          }

          const latitude =
            Number(point[0]);

          const longitude =
            Number(point[1]);

          if (
            !Number.isFinite(latitude) ||
            !Number.isFinite(longitude)
          ) {
            return;
          }

          bounds.extend([
            longitude,
            latitude
          ]);
        }
      );

      if (!bounds.isEmpty()) {
                mapboxDetailMap.fitBounds(
          bounds,
          {
            padding: {
              top: 64,
              bottom: 40,
              left: 48,
              right: 48
            },
            maxZoom: 17,
            duration: 0
          }
        );
      }
    };

    const renderMapboxDetailSafely =
    function () {
      renderMapboxDetail();

      mapboxDetailMap.once(
        'idle',
        function () {
          renderMapboxDetail();
        }
      );
    };

  if (mapboxDetailMap.isStyleLoaded()) {
    renderMapboxDetailSafely();
  } else {
    mapboxDetailMap.once(
      'load',
      renderMapboxDetailSafely
    );
  }
}
function showDetailMap(record) {
  const routeData =
    getDetailRouteData(record);
  if (
    !routeData.hasActual &&
    !routeData.hasPlanned
  ) {
    detailMapElement.innerHTML = '';
    return;
  }

  if (!detailMap) {
    detailMap = L.map('detailMap');

    createFreeRunTripTileLayer().addTo(
      detailMap
    );
  }

  detailRouteLines.forEach(
    function (line) {
      detailMap.removeLayer(line);
    }
  );

  detailRouteLines = [];

  clearDetailRouteDecorations();

  const allPoints = [];

  /*
  RunTrip 예정 경로:
  기록 상세 지도에서는
  전체 예정 경로를 민트색 실선으로 표시한다.
  */
  routeData.plannedSegments.forEach(
    function (segment) {
      segment.forEach(
        function (point) {
          allPoints.push(point);
        }
      );

      if (segment.length < 2) {
        return;
      }

      const plannedLine =
        L.polyline(segment, {
          color: '#76e4d2',
          weight: 6,
          opacity: 0.95,
          lineCap: 'round',
          lineJoin: 'round'
        }).addTo(detailMap);

      detailRouteLines.push(
        plannedLine
      );
    }
  );

  /*
    실제 이동 경로:
    밝은 민트색 실선으로 표시하고
    실제 이동 방향 화살표를 추가한다.
  */
  routeData.actualSegments.forEach(
    function (segment) {
      segment.forEach(
        function (point) {
          allPoints.push(point);
        }
      );

      if (segment.length >= 2) {
        const actualLine =
          L.polyline(segment, {
            color: routeData.isRunTrip ? '#76e4d2' : '#facc15',
            weight: 6,
            opacity: 0.95,
            lineCap: 'round',
            lineJoin: 'round'
          }).addTo(detailMap);

        detailRouteLines.push(
          actualLine
        );
      }
    }
  );

  const markerSegments =
    routeData.hasActual
      ? routeData.actualSegments
      : routeData.plannedSegments;

  const routeStartPoint =
    markerSegments[0][0];

  const lastSegment =
    markerSegments[
      markerSegments.length - 1
    ];

  const routeFinishPoint =
    lastSegment[
      lastSegment.length - 1
    ];

  if (routeData.isRunTrip) {
    const savedOriginPoint =
      getSavedRunTripPlaceLatLng(
        record.originPlace
      );

    const savedDestinationPoint =
      getSavedRunTripPlaceLatLng(
        record.destinationPlace
      );

    const startPoint =
      savedOriginPoint ||
      routeStartPoint;

    const finishPoint =
      savedDestinationPoint ||
      routeFinishPoint;

    detailStartMarker =
      L.marker(startPoint, {
        icon:
          createRunTripDetailMarkerIcon(
            'S',
            'start'
          )
      }).addTo(detailMap);

    const waypointPlaces =
      Array.isArray(
        record.waypointPlaces
      )
        ? record.waypointPlaces
        : [];

    waypointPlaces.forEach(
      function (waypoint, index) {
        const waypointPoint =
          getSavedRunTripPlaceLatLng(
            waypoint
          );

        if (!waypointPoint) {
          return;
        }

        const marker =
          L.marker(
            waypointPoint,
            {
              icon:
                createRunTripDetailMarkerIcon(
                  String(index + 1),
                  'waypoint'
                )
            }
          ).addTo(detailMap);

        detailWaypointMarkers.push(
          marker
        );

        allPoints.push(
          waypointPoint
        );
      }
    );

    detailFinishMarker =
      L.marker(finishPoint, {
        icon:
          createRunTripDetailMarkerIcon(
            'D',
            'destination'
          )
      }).addTo(detailMap);

    allPoints.push(
      startPoint,
      finishPoint
    );
  } else {
    detailStartMarker =
      L.marker(
        routeStartPoint,
        {
          icon:
            createRunMarkerIcon(
              'START',
              'start-marker'
            )
        }
      ).addTo(detailMap);

    detailFinishMarker =
      L.marker(
        routeFinishPoint,
        {
          icon:
            createRunMarkerIcon(
              'FINISH',
              'finish-marker'
            )
        }
      ).addTo(detailMap);
  }

  const bounds =
    L.latLngBounds(allPoints);

  if (bounds.isValid()) {
    detailMap.fitBounds(
      bounds,
      {
        padding: [20, 20]
      }
    );
  }

  setTimeout(function () {
    detailMap.invalidateSize();
  }, 100);
}
function getRecordActivityType(record) {
  if (
    record.activityType === 'runtrip' ||
    record.type === 'runtrip'
  ) {
    return 'runtrip';
  }

  return 'running';
}
function normalizeActivityRecord(record) {
  const activityType =
    getRecordActivityType(record);

  const distanceKm =
    Number(record.distance) || 0;

  const waypointNames =
    Array.isArray(record.waypointNames)
      ? record.waypointNames
          .filter(Boolean)
          .map(function (name) {
            return String(name);
          })
      : [];

  return {
    ...record,

    activityType: activityType,

    date:
      record.date ||
      '날짜 정보 없음',

    startTime:
      record.startTime ||
      '--:--',

    endTime:
      record.endTime ||
      '--:--',

    distance:
      distanceKm.toFixed(2),

    calories:
      Number.isFinite(
        Number(record.calories)
      )
        ? Math.round(
          Number(record.calories)
          )
        : Math.round(
             DEFAULT_RUNNER_WEIGHT_KG *
             distanceKm
          ),

    duration:
      record.duration ||
      '00:00',

    pace:
      record.pace ||
      `--'--"`,

    elevationGain:
      Number.isFinite(Number(record.elevationGain))
        ? Math.round(Number(record.elevationGain))
        : null,

    elevationLoss:
      Number.isFinite(Number(record.elevationLoss))
        ? Math.round(Number(record.elevationLoss))
        : null,

    heartRate:
      Number.isFinite(Number(record.heartRate))
        ? Math.round(Number(record.heartRate))
        : null,

    cadence:
      Number.isFinite(Number(record.cadence))
        ? Math.round(Number(record.cadence))
        : null,

    gpsAccuracy:
      Number.isFinite(Number(record.gpsAccuracy))
        ? Math.round(Number(record.gpsAccuracy))
        : null,

    emotionalPace:
      record.emotionalPace ||
      (
        activityType === 'runtrip'
          ? 'RunTrip Journey'
          : '마음 환기 Pace'
      ),

    originName:
      record.originName ||
      '출발지',

    destinationName:
      record.destinationName ||
      '도착지',

    waypointNames: waypointNames
  };
}

function getRecordCardTitle(record) {
  if (
    record.activityType === 'runtrip'
  ) {
    return (
      `${record.originName} → ` +
      `${record.destinationName}`
    );
  }

  return '일반 러닝';
}

function getRecordCardSubtitle(record) {
  if (
    record.activityType !== 'runtrip'
  ) {
    return (
      `${record.startTime} ~ ` +
      `${record.endTime}`
    );
  }

  const waypointCount =
    record.waypointNames.length;

  const waypointText =
    waypointCount > 0
      ? `경유지 ${waypointCount}개 · `
      : '';

  return (
    waypointText +
    `${record.startTime} ~ ` +
    `${record.endTime}`
  );
}
function getSortedNormalizedRecords() {
  return runRecords
    .map(function (record) {
      return normalizeActivityRecord(
        record
      );
    })
    .sort(function (a, b) {
      return (
        Number(b.id || 0) -
        Number(a.id || 0)
      );
    });
}

function getFilteredRunRecords() {
  const sortedRecords =
    getSortedNormalizedRecords();

  if (
    selectedRecordFilter === 'all'
  ) {
    return sortedRecords;
  }

  return sortedRecords.filter(
    function (record) {
      return (
        record.activityType ===
        selectedRecordFilter
      );
    }
  );
}

function getRecordFilterTitle() {
  if (selectedRecordFilter === 'running') {
    return '러닝 기록';
  }

  if (selectedRecordFilter === 'runtrip') {
    return 'RunTrip 기록';
  }

  return '전체 기록';
}

function renderRecordsSummary() {
  // 기록 페이지 상단 요약 지표 제거
}

function renderRecordsEmptyState() {
  let title =
    '아직 저장된 활동이 없습니다.';

  let description =
    '러닝이나 RunTrip을 완료하면 이곳에서 활동 기록을 확인할 수 있어요.';

  if (
    selectedRecordFilter === 'running'
  ) {
    title =
      '아직 저장된 러닝 기록이 없습니다.';

    description =
      '일반 러닝을 완료하면 이곳에 기록됩니다.';
  }

  if (
    selectedRecordFilter === 'runtrip'
  ) {
    title =
      '아직 저장된 RunTrip 기록이 없습니다.';

    description =
      'RunTrip을 완료하면 이곳에 기록됩니다.';
  }

  recordsList.innerHTML = `
    <div class="records-empty-state">
      <span
        class="records-empty-icon"
        aria-hidden="true"
      >
        ${
          selectedRecordFilter ===
          'runtrip'
            ? '◆'
            : '▤'
        }
      </span>

      <strong>
        ${title}
      </strong>

      <p>
        ${description}
      </p>
    </div>
  `;
}
function renderRunRecords() {
  recordsList.innerHTML = '';

  renderRecordsSummary();

  const filteredRecords =
    getFilteredRunRecords();

  recordsListTitle.textContent =
    getRecordFilterTitle();

  recordsFilteredCount.textContent =
    `${filteredRecords.length}개`;

  if (filteredRecords.length === 0) {
    renderRecordsEmptyState();
    return;
  }

  filteredRecords.forEach(function (record) {
  const recordCard =
    document.createElement('article');

  const activityType =
    record.activityType;

  const isRunTrip =
    activityType === 'runtrip';

  const activityLabel =
    isRunTrip
      ? 'RUNTRIP'
      : 'RUNNING';

  const cardTitle =
    getRecordCardTitle(record);

  const cardSubtitle =
    getRecordCardSubtitle(record);

  const safeDate =
    escapePlaceSearchText(
      record.date
    );

  const safeTitle =
    escapePlaceSearchText(
      cardTitle
    );

  const safeSubtitle =
    escapePlaceSearchText(
      cardSubtitle
    );

  const safeDistance =
    escapePlaceSearchText(
      record.distance
    );

  const safeDuration =
    escapePlaceSearchText(
      record.duration
    );

  const safePace =
    escapePlaceSearchText(
      record.pace
    );

  const safeEmotionalPace =
    escapePlaceSearchText(
      record.emotionalPace
    );

  recordCard.className =
    `record-card ${activityType}-record-card`;

  recordCard.dataset.recordId =
    String(record.id);

  recordCard.setAttribute(
    'tabindex',
    '0'
  );

  recordCard.setAttribute(
    'role',
    'button'
  );

  recordCard.setAttribute(
    'aria-label',
    `${activityLabel} ${cardTitle} 상세 보기`
  );

  recordCard.innerHTML = `
    <div class="record-card-header">
      <span
        class="record-activity-badge"
      >
        ${activityLabel}
      </span>

      <span class="record-card-date">
        ${safeDate}
      </span>
    </div>

    <div class="record-card-title-row">
      <div class="record-card-title-wrap">
        <span class="record-running-badge">
          ${isRunTrip ? 'RUNTRIP' : 'RUNNING'}
        </span>

        <span class="record-card-subtitle">
          ${safeSubtitle}
        </span>
      </div>

      <span
        class="record-card-arrow"
        aria-hidden="true"
      >
        ›
      </span>
    </div>

    <div class="record-card-stats">
      <div class="record-card-stat">
        <span>거리</span>

        <strong>
          ${safeDistance}
          <small>km</small>
        </strong>
      </div>

      <div class="record-card-stat">
        <span>시간</span>

        <strong>
          ${safeDuration}
        </strong>
      </div>

      <div class="record-card-stat record-card-mood-stat">
        <span>나의 Pace</span>

        <button
          class="record-card-pace-toggle"
          type="button"
          data-showing="emotional"
          title="누르면 감성 문구와 숫자 페이스가 전환됩니다"
        >
          ${safeEmotionalPace}
        </button>
      </div>
    </div>

    ${
      isRunTrip
        ? `
          <div class="record-card-footer">
            <span class="record-card-journey-label">
              도시 여행 기록
            </span>
          </div>
        `
        : ''
    }
  `;

  function openRecordDetail() {
    detailActivityType.textContent =
  isRunTrip
    ? 'RUNTRIP'
    : 'RUNNING';

detailActivityType.classList.toggle(
  'runtrip-detail-type',
  isRunTrip
);

detailActivityType.classList.toggle(
  'running-detail-type',
  !isRunTrip
);

    detailDate.textContent =
      record.date;

    detailTimeRange.textContent =
      `${record.startTime} ~ ${record.endTime}`;

    detailDistance.textContent =
      `${record.distance} km`;

    detailDuration.textContent =
      record.duration;

    detailCalories.textContent =
  `${record.calories} kcal`;

    detailAveragePace.textContent =
      record.pace || `--'--"`;

    detailElevationGain.textContent =
      record.elevationGain === null
        ? '측정되지 않음'
        : `${record.elevationGain} m`;

    detailHeartRate.textContent =
      record.heartRate === null
        ? '측정되지 않음'
        : `${record.heartRate} bpm`;

    detailCadence.textContent =
      record.cadence === null
        ? '측정되지 않음'
        : `${record.cadence} spm`;

if (isRunTrip) {
  detailRunTripInfo.classList.remove(
    'hidden'
  );

  detailRunTripOrigin.textContent =
    record.originName;

  detailRunTripDestination.textContent =
    record.destinationName;

  if (
    Array.isArray(
      record.waypointNames
    ) &&
    record.waypointNames.length > 0
  ) {
    detailRunTripWaypointsWrap.classList.remove(
      'hidden'
    );

    detailRunTripWaypoints.innerHTML =
      record.waypointNames
        .map(function (
          waypointName,
          index
        ) {
          return `
            <div class="detail-runtrip-waypoint">
              <span
                class="detail-runtrip-waypoint-number"
              >
                ${index + 1}
              </span>

              <strong
                class="detail-runtrip-waypoint-name"
              >
                ${escapePlaceSearchText(
                  waypointName
                )}
              </strong>
            </div>
          `;
        })
        .join('');
  } else {
    detailRunTripWaypointsWrap.classList.add(
      'hidden'
    );

    detailRunTripWaypoints.innerHTML =
      '';
  }
} else {
  detailRunTripInfo.classList.add(
    'hidden'
  );

  detailRunTripWaypointsWrap.classList.add(
    'hidden'
  );

  detailRunTripWaypoints.innerHTML =
    '';
}

    detailPaceTitle.textContent =
      'Pace Mood';

    detailNumericPace.textContent =
      record.emotionalPace;

    detailPaceHint.textContent =
      '터치하면 숫자 Pace로 바뀝니다';

    detailNumericPace.dataset.showing =
      'emotional';

    detailNumericPace.dataset.numericPace =
      record.pace;

    detailNumericPace.dataset.emotionalPace =
      record.emotionalPace;

    renderDetailSplits(record);

    if (isRunTrip) {
      renderRunTripMomentPhotos(record);
    } else {
      frtMomentVersion++;

      const oldMoments = detailMemory.querySelector('.runtrip-moments');
      if (oldMoments) {
        oldMoments.remove();
      }
    }

    const hasPhoto =
      Boolean(record.photo);

    const hasMemo =
      Boolean(record.memo);

    if (!isRunTrip && (hasPhoto || hasMemo)) {
      detailMemory.classList.remove(
        'hidden'
      );

      if (hasPhoto) {
        detailRunPhoto.src =
          record.photo;

        detailRunPhoto.classList.remove(
          'hidden'
        );
      } else {
        detailRunPhoto.removeAttribute(
          'src'
        );

        detailRunPhoto.classList.add(
          'hidden'
        );
      }

      if (hasMemo) {
        detailRunMemo.textContent =
          record.memo;

        detailRunMemoWrap.classList.remove(
          'hidden'
        );
      } else {
        detailRunMemo.textContent = '';

        detailRunMemoWrap.classList.add(
          'hidden'
        );
      }
    } else {
      detailMemory.classList.add(
        'hidden'
      );

      detailRunPhoto.removeAttribute(
        'src'
      );

      detailRunPhoto.classList.add(
        'hidden'
      );

      detailRunMemo.textContent = '';

      detailRunMemoWrap.classList.add(
        'hidden'
      );
    }

    selectedDetailRecord =
      record;

    frtShowRunningPhotos(record);

    const detailRouteData =
      getDetailRouteData(record);

    const hasRoute =
      detailRouteData.hasActual ||
      detailRouteData.hasPlanned;

    detailMapSection.classList.toggle(
      'hidden',
      !hasRoute
    );

    map.getContainer().style.display =
      'none';

    controlsSection.style.display =
      'none';

    recordsSection.classList.add(
      'hidden'
    );

    recordDetail.classList.remove(
      'hidden'
    );

    if (hasRoute) {
  detailMapElement.style.display =
    'none';

  if (mapboxDetailMapElement) {
    mapboxDetailMapElement.style.display =
      'block';
  }

  requestAnimationFrame(function () {
    showMapboxDetailMap(record);
  });
}
  }

  recordCard.addEventListener(
    'click',
    function () {
      openRecordDetail();
    }
  );

  recordCard.addEventListener(
    'keydown',
    function (event) {
      if (event.target !== recordCard) {
        return;
      }

      if (
        event.key !== 'Enter' &&
        event.key !== ' '
      ) {
        return;
      }

      event.preventDefault();
      openRecordDetail();
    }
  );

  const paceToggle =
    recordCard.querySelector(
      '.record-card-pace-toggle'
    );

  paceToggle.addEventListener(
    'click',
    function (event) {
      event.stopPropagation();

      if (
        paceToggle.dataset.showing ===
        'emotional'
      ) {
        paceToggle.textContent =
          record.pace;

        paceToggle.dataset.showing =
          'number';
      } else {
        paceToggle.textContent =
          record.emotionalPace;

        paceToggle.dataset.showing =
          'emotional';
      }
    }
  );

  recordsList.appendChild(
  recordCard
);
});
}
recordsFilterTabs.forEach(function (tab) {
  tab.addEventListener(
    'click',
    function () {
      selectedRecordFilter =
        tab.dataset.recordFilter ||
        'all';

      recordsFilterTabs.forEach(
        function (item) {
          const isActive =
            item === tab;

          item.classList.toggle(
            'active',
            isActive
          );

          item.setAttribute(
            'aria-selected',
            String(isActive)
          );
        }
      );

      renderRunRecords();
    }
  );
});
// STEP 5-5 프로필 사진 준비 작업 중복 방지
let frtProfileFlight = null;

// STEP 5-7-3-D-4-1 마지막 프로필 조회 상태
let frtLastOwnRequest = null;

function renderRecordProfileFeed(fromSync = false) {
  // STEP 6-8-2-6 보류 중인 프로필 갱신 정리
  frtProfileWait?.disconnect();
  frtProfileWait = null;

  // STEP 6-7-6 직접 갱신 시 예약된 중복 요청 취소
  clearTimeout(frtProfileSyncTimer);
  frtProfileSyncTimer = null;

  const profileTotalDistanceHero = document.getElementById('profileTotalDistanceHero');
  const profileRunCountHero = document.getElementById('profileRunCountHero');
  const profileTotalDistance = document.getElementById('profileTotalDistance');
  const profileRunCount = document.getElementById('profileRunCount');
  const profileRunTripCount =
    document.getElementById('profileRunTripCount');
  const profileRecentRuns = document.getElementById('profileRecentRuns');
  const publishedRecords =
    runRecords.filter(function (record) {
      return Boolean(record.publishedContentPhotoId);
    });
  const runCount = runRecords.length;
  const runTripCount = runRecords.filter(function (record) {
    return getRecordActivityType(record) === 'runtrip';
  }).length;

  const totalDistanceKm = runRecords.reduce(function (sum, record) {
    return sum + (Number(record.distance) || 0);
  }, 0);

  if (profileTotalDistanceHero) {
    profileTotalDistanceHero.textContent = totalDistanceKm.toFixed(1);
  }

  if (profileRunCountHero) {
    profileRunCountHero.textContent = runCount;
  }

  if (profileTotalDistance) {
    profileTotalDistance.textContent = totalDistanceKm.toFixed(1) + 'km';
  }

  if (profileRunCount) {
    profileRunCount.textContent = runCount;
  }

  if (profileRunTripCount) {
    profileRunTripCount.textContent = runTripCount;
  }

  if (!profileRecentRuns) {
    return;
  }

  // STEP 8-5-2-1 내 기록프로필피드 중복 렌더링 방지
  // 서버 게시물과 기기 저장 사진을 합친 후 한 번만 표시
  if (
    frtRecordsState.ready &&
    frtRecordsState.owner &&
    frtRecordsState.owner !== 'guest' &&
    typeof window.frtCompleteOwnGrid === 'function'
  ) {
    // STEP 5-5 동일한 사진을 준비 중이면 자동 갱신만 생략
    const owner = frtRecordsState.owner;
    const epoch = frtRecordsState.epoch;

    // 현재 게시물의 구성 및 수정 상태 확인
    const key = JSON.stringify(
      publishedRecords.map(p => [
        p.id,
        p.publishedContentPhotoId,
        p.publishedAt,
        p.publishedCaption
      ])
    );

        // STEP 5-7-3-D-4-1
    // 같은 프로필의 자동 갱신을 한 번으로 통합
    const screen = profileRecentRuns.closest(
      '#profileFeedScreen'
    );

    const ownVisible =
      screen &&
      !screen.classList.contains('hidden') &&
      !screen.classList.contains(
        'frt-viewing-public-profile'
      );

    // 내 프로필 화면이 닫혀 있으면 자동 조회 생략
    if (fromSync === true && !ownVisible) {
      return;
    }

    const last = frtLastOwnRequest;
    const now = performance.now();

    // 동일한 계정과 게시물 구성 확인
    if (
      fromSync === true &&
      last?.grid === profileRecentRuns &&
      last.owner === owner &&
      last.epoch === epoch &&
      last.key === key
    ) {
      // 최근 3초 이내 자동 갱신 통합
      const remaining = 3000 - (now - last.at);

      if (remaining > 0) {
        frtProfileSyncTimer = setTimeout(() => {
          frtProfileSyncTimer = null;

          frtRefreshProfileAfterSync(
            owner,
            epoch
          );
        }, Math.ceil(remaining));

        return;
      }
    }
    // 동일 계정, 동일 게시물의 준비 작업이 진행 중이면
    // 운동 기록 동기화로 인한 중복 갱신 생략
    if (
      fromSync === true &&
      frtProfileFlight?.grid === profileRecentRuns &&
      frtProfileFlight.owner === owner &&
      frtProfileFlight.epoch === epoch &&
      frtProfileFlight.key === key
    ) {
      return;
    }

    // 현재 진행 중인 프로필 준비 작업 등록
    const flight = {
      grid: profileRecentRuns,
      owner,
      epoch,
      key
    };

    frtProfileFlight = flight;

    // STEP 5-7-3-D-4-1
    // 실제 내 프로필 화면의 조회 상태 기록
    Promise.resolve().then(() => {
      if (
        frtProfileFlight === flight &&
        screen &&
        !screen.classList.contains('hidden') &&
        !screen.classList.contains(
          'frt-viewing-public-profile'
        )
      ) {
        frtLastOwnRequest = {
          ...flight,
          at: now
        };
      }
    });

    void window.frtCompleteOwnGrid(
      profileRecentRuns,
      owner,
      epoch,
      publishedRecords
    ).finally(() => {
      // 새로운 작업이 시작됐다면 이전 작업이 지우지 않도록 보호
      if (frtProfileFlight === flight) {
        frtProfileFlight = null;
      }
    });

    return;
  }

  if (publishedRecords.length === 0) {
    profileRecentRuns.innerHTML = `
      <div class="feed-card small-feed-card">
        <strong>0.00km</strong>
        <span>아직 게시한 콘텐츠가 없습니다</span>
      </div>
    `;
    return;
  }

profileRecentRuns.innerHTML =
  publishedRecords
    .slice()
    .sort(function (a, b) {
      return (b.publishedAt || b.id || 0) -
        (a.publishedAt || a.id || 0);
    })
  .map(function (record) {
    const mood = record.emotionalPace || '마음 환기 Pace';
    const memo = record.memo || '';

    if (record.publishedContentPhotoId) {
      const photoId = encodeURIComponent(
        String(record.publishedContentPhotoId)
      );

      return `
        <div class="feed-card recent-run-card">
          <img
            class="recent-run-photo"
            data-frt-content-photo="${photoId}"
            data-frt-source-record="${encodeURIComponent(String(record.id))}"
            alt="게시한 콘텐츠를 불러오고 있어요."
          />
          ${record.publishedCaption
            ? `<p class="frt-published-caption">${escapePlaceSearchText(record.publishedCaption)}</p>`
            : ''}
        </div>
      `;
    }

    if (record.photo) {
      return `
        <div class="feed-card recent-run-card">
          <img
            class="recent-run-photo"
            src="${record.photo}"
            alt="러닝 기록 사진"
          />

          <div class="recent-run-content">
            <div class="recent-run-topline">
              <strong class="recent-run-distance">${record.distance}km</strong>
              <span class="recent-run-mood">${mood}</span>
            </div>

            ${memo ? `<p class="recent-run-memo">${memo}</p>` : ''}
          </div>
        </div>
      `;
    }

    return `
      <div class="feed-card recent-run-card no-photo">
        <div class="recent-run-topline">
          <strong class="recent-run-distance">${record.distance}km</strong>
          <span class="recent-run-mood">${mood}</span>
        </div>

        ${memo ? `<p class="recent-run-memo">${memo}</p>` : ''}
      </div>
    `;
  })
  .join('');

  frtLoadPublishedContentImages(profileRecentRuns);
}

renderRunRecords();
renderRecordProfileFeed();

startBtn.addEventListener('click', async function () {
  console.log('러닝 시작 버튼 클릭됨');

  unlockFreeRunTripVoiceGuidance();

  const isNewRunningSession =
    !isRunning &&
    seconds === 0 &&
    !paused;

  if (isNewRunningSession) {
    const countdownCompleted =
      await showActivityCountdown('RUNNING');

    if (!countdownCompleted) {
      return;
    }

        announceRunningStart();
  }

  hideRunTripMapPlaceSheet();

if (!isRunning) {
  runningIdlePanel.classList.add('hidden');
  runningDashboard.classList.remove('hidden');

  map.getContainer().style.display =
    'none';

  const mapboxMainContainer =
    document.getElementById(
      'mapboxMainMap'
    );

  if (mapboxMainContainer) {
    mapboxMainContainer.style.display =
      'block';
  }

  if (freeRunTripMapboxMainMap) {
    requestAnimationFrame(function () {
      freeRunTripMapboxMainMap.resize();
    });
  }

  isRunningMapFollowing = true;
  updateRunningFollowState();

  if (seconds === 0) {
    runStartTime = new Date();
    resetRunningVoiceGuidance();
    totalElevationGain = 0;
    totalElevationLoss = 0;
    lastValidAltitude = null;
    elevationReferenceAltitude = null;
    recentAltitudeSamples = [];
    currentSmoothedAltitude = null;
    splitStartAltitude = null;
    lastRunningGpsAccuracy = null;
runningGpsDiagnosticLog = [];

runningCalories.textContent = '0 kcal';
runningElevationGain.textContent = '0 m';
runningHeartRate.textContent = '-- bpm';
runningCadence.textContent = '-- spm';
runningGpsStatus.textContent = 'GPS 위치 확인 중';
  routeCoordinates = [];
  routeSegments = [];
  activeRouteSegment = [];
  runningRouteNeedsNewSegment = false;


  clearMapboxRunningRoute();

  beginNewRouteSegment();

    splitRecords = [];
    nextSplitDistanceMeters = 1000;
    splitStartElapsedSeconds = 0;
    lastGpsElapsedSeconds = 0;
  }

  if (paused) {
  /*
    일시정지 후 재시작하는 순간
    이전 경로와 완전히 분리된 새 세그먼트를 만든다.
    이후 첫 GPS 좌표부터 이 새 세그먼트에 기록한다.
  */
  routeLine = null;
  activeRouteSegment = null;

  beginNewRouteSegment();

  runningRouteNeedsNewSegment = false;

  lastValidPosition = null;
  lastValidAltitude = null;
  elevationReferenceAltitude = null;
  recentAltitudeSamples = [];
  currentSmoothedAltitude = null;
  splitStartAltitude = null;
  recentPositions = [];

  lastGpsElapsedSeconds = seconds;

  console.log(
    '러닝 새 경로 세그먼트 시작:',
    routeSegments.length
  );

  paused = false;
}

pauseBtn.textContent = '일시정지';

isRunning = true;
hideBottomNavigation();
updateRunningFollowState();

  setTimeout(function () {
  map.invalidateSize();
}, 100);

  timerInterval = setInterval(function () {
    seconds++;

    const minutes = String(Math.floor(seconds / 60)).padStart(2, '0');
    const remainingSeconds = String(seconds % 60).padStart(2, '0');

    timer.textContent = `${minutes}:${remainingSeconds}`;
    console.log('타이머 실행 중:', timer.textContent);
  }, 1000);
watchId = navigator.geolocation.watchPosition(
function (position) {
  // 일시정지 직후 늦게 도착한 위치값은 저장하지 않는다.
  if (!isRunning || paused) {
    console.log('일시정지 상태 GPS 무시');
    return;
  }

  console.log('GPS 성공');
  console.log(position);

   const latitude = position.coords.latitude;
const longitude = position.coords.longitude;
const accuracy = position.coords.accuracy;
lastRunningGpsAccuracy = Number.isFinite(accuracy) ? accuracy : null;

console.log(latitude, longitude, accuracy);

if (accuracy > MAX_ACCURACY) {
  console.log(
    'GPS 정확도 낮음, 좌표 무시:',
    accuracy
  );

  const altitudeData = getAltitudeData(position);

  addGpsDiagnostic(runningGpsDiagnosticLog, {
    accepted: false,
    reason: 'low-accuracy',
    latitude: Number(latitude.toFixed(7)),
    longitude: Number(longitude.toFixed(7)),
    accuracy: Number(accuracy.toFixed(1)),
    altitude: altitudeData.altitude,
    altitudeAccuracy: altitudeData.altitudeAccuracy,
    totalDistanceMeters: Number(totalDistance.toFixed(2))
  });

  runningGpsStatus.textContent =
    'GPS 정확도 확인 중';

  return;
}

runningGpsStatus.textContent =
  'GPS 연결됨';

const gpsTimestamp = Number(position.timestamp) || Date.now();

const smoothedPosition = getSmoothedPosition(
  latitude,
  longitude,
  accuracy
);
if (lastValidPosition) {
  const distanceFromLast = calculateDistance(
    lastValidPosition.latitude,
    lastValidPosition.longitude,
    smoothedPosition.latitude,
    smoothedPosition.longitude
  );

  const minimumAcceptedDistance =
    getMinimumAcceptedDistance(
      accuracy,
      lastValidPosition.accuracy
    );

  const timing = getGpsSampleTiming(
    lastValidPosition.timestamp,
    gpsTimestamp
  );

  const speedMetersPerSecond = getGpsSpeedMetersPerSecond(
    distanceFromLast,
    lastValidPosition.timestamp,
    gpsTimestamp
  );

  const altitudeData = getAltitudeData(position);

  const commonDiagnostic = {
    latitude: Number(latitude.toFixed(7)),
    longitude: Number(longitude.toFixed(7)),
    smoothedLatitude: Number(smoothedPosition.latitude.toFixed(7)),
    smoothedLongitude: Number(smoothedPosition.longitude.toFixed(7)),
    accuracy: Number(accuracy.toFixed(1)),
    previousAccuracy: Number((lastValidPosition.accuracy || accuracy).toFixed(1)),
    altitude: altitudeData.altitude,
    altitudeAccuracy: altitudeData.altitudeAccuracy,
    elapsedMs: timing.elapsedMs,
    rawDistanceMeters: Number(distanceFromLast.toFixed(2)),
    speedMetersPerSecond:
      Number.isFinite(speedMetersPerSecond)
        ? Number(speedMetersPerSecond.toFixed(2))
        : null,
    minimumAcceptedDistanceMeters: Number(minimumAcceptedDistance.toFixed(2)),
    totalDistanceBeforeMeters: Number(totalDistance.toFixed(2))
  };

  if (
    isGpsSampleTooSoon(
      lastValidPosition.timestamp,
      gpsTimestamp
    )
  ) {
    addGpsDiagnostic(runningGpsDiagnosticLog, {
      ...commonDiagnostic,
      accepted: false,
      reason: 'sample-too-soon',
      reflectedDistanceMeters: 0,
      totalDistanceMeters: Number(totalDistance.toFixed(2))
    });
    return;
  }

  if (
    distanceFromLast <
    minimumAcceptedDistance
  ) {
    console.log(
      'GPS 흔들림 또는 짧은 이동 좌표 무시:',
      distanceFromLast,
      '최소 기준:',
      minimumAcceptedDistance
    );

    addGpsDiagnostic(runningGpsDiagnosticLog, {
      ...commonDiagnostic,
      accepted: false,
      reason: 'below-distance-threshold',
      reflectedDistanceMeters: 0,
      totalDistanceMeters: Number(totalDistance.toFixed(2))
    });

    return;
  }

  if (
    isImplausibleRunningJump(
      distanceFromLast,
      lastValidPosition.timestamp,
      gpsTimestamp
    )
  ) {
    console.log(
      '비정상적인 GPS 순간 이동 무시:',
      distanceFromLast
    );

    recentPositions = [
      {
        latitude: latitude,
        longitude: longitude,
        accuracy: Math.max(1, accuracy)
      }
    ];

    addGpsDiagnostic(runningGpsDiagnosticLog, {
      ...commonDiagnostic,
      accepted: false,
      reason: 'implausible-speed',
      reflectedDistanceMeters: 0,
      totalDistanceMeters: Number(totalDistance.toFixed(2))
    });

    return;
  }

  const previousDistance = totalDistance;
  const previousElapsedSeconds = lastGpsElapsedSeconds;
  const previousAltitude = currentSmoothedAltitude;
  const calibratedDistance =
    getCalibratedGpsDistance(
      distanceFromLast
    );

  totalDistance += calibratedDistance;

  announceRunningDistanceMilestones(
    previousDistance,
    totalDistance
  );

  const smoothedAltitude = updateRunningElevation(position);

  addGpsDiagnostic(runningGpsDiagnosticLog, {
    ...commonDiagnostic,
    accepted: true,
    reason: 'distance-added',
    calibratedDistanceMeters: Number(calibratedDistance.toFixed(2)),
    reflectedDistanceMeters: Number(calibratedDistance.toFixed(2)),
    calibrationFactor: GPS_DISTANCE_CALIBRATION_FACTOR,
    smoothedAltitude:
      Number.isFinite(smoothedAltitude)
        ? Number(smoothedAltitude.toFixed(2))
        : null,
    elevationGainMeters: Number(totalElevationGain.toFixed(2)),
    elevationLossMeters: Number(totalElevationLoss.toFixed(2)),
    totalDistanceMeters: Number(totalDistance.toFixed(2))
  });

  addCompletedSplits(
    previousDistance,
    calibratedDistance,
    previousElapsedSeconds,
    seconds,
    previousAltitude,
    smoothedAltitude
  );

  distanceDisplay.textContent =
  `${(totalDistance / 1000).toFixed(2)} km`;

runningCalories.textContent =
  `${calculateCalories(totalDistance)} kcal`;

if (totalDistance > 0 && seconds > 0) {
  paceDisplay.textContent =
    formatPaceFromSeconds(
      seconds,
      totalDistance
    );
}


console.log('총 이동거리:', totalDistance);
} else {
  const initialAltitude = updateRunningElevation(position);
  const altitudeData = getAltitudeData(position);

  addGpsDiagnostic(runningGpsDiagnosticLog, {
    accepted: true,
    reason: 'initial-position',
    latitude: Number(latitude.toFixed(7)),
    longitude: Number(longitude.toFixed(7)),
    smoothedLatitude: Number(smoothedPosition.latitude.toFixed(7)),
    smoothedLongitude: Number(smoothedPosition.longitude.toFixed(7)),
    accuracy: Number(accuracy.toFixed(1)),
    altitude: altitudeData.altitude,
    altitudeAccuracy: altitudeData.altitudeAccuracy,
    smoothedAltitude:
      Number.isFinite(initialAltitude)
        ? Number(initialAltitude.toFixed(2))
        : null,
    reflectedDistanceMeters: 0,
    totalDistanceMeters: Number(totalDistance.toFixed(2))
  });
}

lastValidPosition = {
  latitude: smoothedPosition.latitude,
  longitude: smoothedPosition.longitude,
  timestamp: gpsTimestamp,
  accuracy: accuracy
};

lastGpsElapsedSeconds = seconds;

const currentRoutePoint = [
  smoothedPosition.latitude,
  smoothedPosition.longitude
];

appendRoutePointToActiveSegment(currentRoutePoint);

const currentLatLng = [
  smoothedPosition.latitude,
  smoothedPosition.longitude
];

if (!currentMarker) {
  currentMarker = L.marker(currentLatLng).addTo(map);
} else {
  currentMarker.setLatLng(currentLatLng);
}
updateMapboxRunningCurrentMarker(
  currentLatLng
);
if (isRunningMapFollowing) {
  centerRunningMapOnPosition(
    currentLatLng,
    {
      animate: false
    }
  );

  centerMapboxRunningMapOnPosition(
    currentLatLng,
    {
      animate: false
    }
  );
}
},

function (error) {
    console.log('GPS 에러 발생');
    console.log(error);
  },

  {
    enableHighAccuracy: true,
    timeout: 15000,
    maximumAge: 0
  }
);
}
});
pauseBtn.addEventListener('click', function () {
  // 이미 일시정지 상태라면 기존 시작 로직으로 재개한다.
  if (paused && !isRunning) {
    console.log('러닝 다시 시작');

    startBtn.click();
    return;
  }

  if (!isRunning) {
    return;
  }

  console.log('일시정지 버튼 클릭됨');

  // 먼저 상태를 변경해 대기 중인 GPS 콜백도 무시한다.
  paused = true;
  isRunning = false;

  cancelFreeRunTripVoiceGuidance();

  clearInterval(timerInterval);
  timerInterval = null;

  if (watchId !== null && watchId !== undefined) {
    navigator.geolocation.clearWatch(watchId);

    console.log(
      'pause watchId 종료:',
      watchId
    );
  }

  watchId = null;

  // 현재 경로 세그먼트를 닫는다.
  // 재시작할 때 새 세그먼트를 만들어
  // 일시정지 구간의 대각선 연결을 방지한다.
  routeLine = null;
  activeRouteSegment = null;
  runningRouteNeedsNewSegment = true;

  lastValidPosition = null;
  lastValidAltitude = null;
  elevationReferenceAltitude = null;
  recentAltitudeSamples = [];
  currentSmoothedAltitude = null;
  splitStartAltitude = null;
  recentPositions = [];

  pauseBtn.textContent = '다시 시작';

  runningGpsStatus.textContent =
    'GPS 일시정지';

  updateRunningFollowState();
});
runningFollowStateBtn.addEventListener(
  'click',
  function () {
    if (!isRunning || paused) {
      return;
    }

        isRunningMapFollowing = true;

    if (
      isRunningMapFollowing &&
      lastValidPosition
    ) {
      centerRunningMapOnPosition(
        [
          lastValidPosition.latitude,
          lastValidPosition.longitude
        ],
        { animate: true }
      );
      centerMapboxRunningMapOnPosition(
       [
         lastValidPosition.latitude,
         lastValidPosition.longitude
       ],
       { animate: true }
     );
    }

    updateRunningFollowState();
  }
);

map.on('dragstart', function () {
  if (
    !isRunning ||
    paused ||
    !isRunningMapFollowing
  ) {
    return;
  }

  isRunningMapFollowing = false;
  updateRunningFollowState();
});

freeRunTripMapboxMainMap?.on(
  'dragstart',
  function () {
    if (
      !isRunning ||
      paused ||
      !isRunningMapFollowing
    ) {
      return;
    }

    isRunningMapFollowing = false;
    updateRunningFollowState();
  }
);
function showActivityPaceMoodModal() {
  const isRunTrip =
    Boolean(pendingRunTripMoodContext);

  const hasArrived =
    isRunTrip &&
    pendingRunTripMoodContext.arrived;

  backFromPaceMoodBtn.textContent = isRunTrip
    ? '런트립 계속하기'
    : '러닝 계속하기';

  backFromPaceMoodBtn.classList.toggle(
    'hidden',
    hasArrived
  );

  saveRunWithMoodBtn.style.gridColumn =
    hasArrived ? '1 / -1' : '';

  document
    .querySelectorAll('.pace-mood-option')
    .forEach(function (button) {
      button.classList.toggle(
        'active',
        button.dataset.mood === selectedPaceMood
      );
    });

  paceMoodModal.classList.remove('hidden');
}
function connectReliableSafariTap(button) {
  if (!button) {
    return;
  }

  button.style.touchAction =
    'manipulation';

  button.addEventListener(
    'touchend',
    function (event) {
      event.preventDefault();

      button.click();
    },
    {
      passive: false
    }
  );
}

connectReliableSafariTap(
  stopBtn
);

connectReliableSafariTap(
  saveRunWithMoodBtn
);
stopBtn.addEventListener('click', function () {
  console.log('러닝 종료 버튼 클릭됨');

  addGpsDiagnostic(runningGpsDiagnosticLog, {
    accepted: true,
    reason: 'stop-button',
    displayedDistance: distanceDisplay.textContent,
    totalDistanceMeters: Number(totalDistance.toFixed(2)),
    elapsedSeconds: seconds
  });

  // 종료를 누른 순간부터 늦게 도착하는 GPS 좌표를 무시한다.
  isRunning = false;
  paused = true;

  announceRunningEnd();

  clearInterval(timerInterval);

  if (watchId !== null && watchId !== undefined) {
    navigator.geolocation.clearWatch(watchId);
    console.log('watchId 종료:', watchId);
  }

    watchId = null;

  pendingRunTripMoodContext = null;
  showActivityPaceMoodModal();
});
backFromPaceMoodBtn.addEventListener(
  'click',
  function () {
    if (paceMoodModal.classList.contains('hidden')) {
      return;
    }

    if (pendingRunTripMoodContext) {
      if (pendingRunTripMoodContext.arrived) {
        return;
      }

      pendingRunTripMoodContext = null;

      paceMoodModal.classList.add('hidden');
      cancelFreeRunTripVoiceGuidance();

      hasRunTripArrivalNotified = false;
      runTripDestinationArrivalHits = 0;

      saveActiveRunTripState();
      pauseRunTripBtn.click();

      return;
    }

    paceMoodModal.classList.add('hidden');

    // 종료 음성이 재생 중이라면 멈추고
    // 종료 직전까지 측정한 시간·거리·경로를 유지한 채
    // 일반 러닝을 다시 시작한다.
    cancelFreeRunTripVoiceGuidance();
    startBtn.click();
  }
);
saveRunWithMoodBtn.addEventListener('click', async function () {
  if (
    paceMoodModal.classList.contains('hidden') ||
    saveRunWithMoodBtn.disabled
  ) {
    return;
  }

  if (
    pendingRunTripMoodContext &&
    isPhotoProcessing
  ) {
    alert(
      '사진을 저장하고 있어요. 잠시 후 다시 저장해 주세요.'
    );

    return;
  }

  const activeMoodButton = document.querySelector('.pace-mood-option.active');

  if (activeMoodButton) {
    selectedPaceMood = activeMoodButton.dataset.mood;

    try {
  localStorage.setItem(
    'selectedPaceMood',
    selectedPaceMood
  );
} catch (error) {
  console.warn(
    'Pace Mood 설정 저장 실패:',
    error
  );
}
  }

    // STEP 6-5-31-6-7A RunTrip 저장 완료 대기
  if (pendingRunTripMoodContext) {
    const completionContext =
      pendingRunTripMoodContext;

    const wasDisabled = backFromPaceMoodBtn.disabled;
    const epoch = frtRecordsState.epoch;

    saveRunWithMoodBtn.disabled = true;
    backFromPaceMoodBtn.disabled = true;

    try {
      const savedRecord =
        await completeRunTrip(completionContext);

      if (
        !savedRecord ||
        frtRecordsState.epoch !== epoch ||
        pendingRunTripMoodContext !== completionContext
      ) {
        return;
      }

      pendingRunTripMoodContext = null;
      paceMoodModal.classList.add('hidden');

      if (completionContext.arrived) {
        showRunTripArrivalNotice({
          announce: false
        });
      }
    } finally {
      saveRunWithMoodBtn.disabled = false;
      backFromPaceMoodBtn.disabled = wasDisabled;
    }

    return;
  }

  // STEP 6-5-31-6-4A 일반 러닝 저장 완료 대기
  let savedRunRecord;

  saveRunWithMoodBtn.disabled = true;

  const wasDisabled = backFromPaceMoodBtn.disabled;
  backFromPaceMoodBtn.disabled = true;

  try {
    savedRunRecord = await saveRunRecord();

  } catch (error) {
    console.error(
      '일반 러닝 기록 저장 오류',
      error
    );

  } finally {
    saveRunWithMoodBtn.disabled = false;
    backFromPaceMoodBtn.disabled = wasDisabled;
  }

if (!savedRunRecord) {
  alert(
    '러닝 기록을 저장하지 못했어요. 기록은 그대로 유지하고 있으니 다시 저장해 주세요.'
  );

  return;
}

resetRunMemoryInputs();

paceMoodModal.classList.add('hidden');

  seconds = 0;
  timer.textContent = '00:00';
  totalDistance = 0;
totalElevationGain = 0;
totalElevationLoss = 0;
lastValidAltitude = null;
elevationReferenceAltitude = null;
recentAltitudeSamples = [];
currentSmoothedAltitude = null;
splitStartAltitude = null;
lastRunningGpsAccuracy = null;

distanceDisplay.textContent = '0.00 km';
paceDisplay.textContent = `--'--"`;

runningCalories.textContent = '0 kcal';
runningElevationGain.textContent = '0 m';
runningHeartRate.textContent = '-- bpm';
runningCadence.textContent = '-- spm';

runningGpsStatus.textContent =
  'GPS 연결 준비';

routeCoordinates = [];
routeSegments = [];
activeRouteSegment = [];
runningRouteNeedsNewSegment = false;

clearMapboxRunningRoute();

recentPositions = [];
lastValidPosition = null;

splitRecords = [];
nextSplitDistanceMeters = 1000;
splitStartElapsedSeconds = 0;
lastGpsElapsedSeconds = 0;
resetRunningVoiceGuidance();

  routeLines.forEach(function (line) {
    map.removeLayer(line);
  });

  routeLines = [];
  routeLine = null;

  if (currentMarker) {
    map.removeLayer(currentMarker);
    currentMarker = null;
  }
   if (mapboxRunningCurrentMarker) {
    mapboxRunningCurrentMarker.remove();
    mapboxRunningCurrentMarker = null;
  }
  isRunning = false;
  runStartTime = null;
  paused = false;
  isRunningMapFollowing = true;
  updateRunningFollowState();
  runningDashboard.classList.add('hidden');
  runningIdlePanel.classList.remove('hidden');

  if (savedRunRecord) {
    setTimeout(function () {
      selectedRecordFilter = 'all';

      recordsFilterTabs.forEach(
        function (tab) {
          const isActive =
            tab.dataset.recordFilter === 'all';

          tab.classList.toggle(
            'active',
            isActive
          );

          tab.setAttribute(
            'aria-selected',
            String(isActive)
          );
        }
      );

      openAppPage('records');

      const savedRecordCard =
        recordsList.querySelector(
          `[data-record-id="${savedRunRecord.id}"]`
        );

      if (savedRecordCard) {
        savedRecordCard.click();
      }
    }, 0);
  }
});
if (detailTakePhotoBtn && detailCameraInput) {
  detailTakePhotoBtn.addEventListener(
    'click',
    function () {
      if (!selectedDetailRecord) {
        return;
      }

      pendingRunTripPhotoContext = null;
      detailCameraInput.value = '';
      detailCameraInput.click();
    }
  );

  detailCameraInput.addEventListener(
    'change',
    async function () {
      const capturedFile =
        detailCameraInput.files &&
        detailCameraInput.files[0];

      if (!capturedFile || isPhotoProcessing) {
        return;
      }

      isPhotoProcessing = true;

const photoOwner =
  frtRecordsState.owner;

const photoEpoch =
  frtRecordsState.epoch;

const isPhotoOwnerCurrent =
  function () {
    return (
      frtRecordsState.ready &&
      frtRecordsState.owner ===
        photoOwner &&
      frtRecordsState.epoch ===
        photoEpoch
    );
  };

// STEP 6-5-31-6-5 촬영 대상 기록 고정
const arrivalId = completedRunTripRecordId;
const photoContext = pendingRunTripPhotoContext;
const detailId = selectedDetailRecord?.id;

try {
  const dataUrl =
    await compressRunPhoto(capturedFile);

  if (
    photoContext !== pendingRunTripPhotoContext ||
    arrivalId !== completedRunTripRecordId
  ) {
    return;
  }

  if (!isPhotoOwnerCurrent()) {
    return;
  }

        const capturedAt =
          new Date().toISOString();

        if (
          pendingRunTripPhotoContext &&
          isRunTripFollowing
        ) {
          const context = {
            ...pendingRunTripPhotoContext,
            capturedAt: capturedAt
          };

          const photoId =
            `runtrip-photo-${Date.now()}-${Math.random()
              .toString(36)
              .slice(2, 8)}`;

          await saveRunTripPhotoToDatabase({
            id: photoId,
            recordId: null,
            sessionId: context.sessionId,
            activityType: 'runtrip',
            source: context.source,
            checkpointNumber: context.checkpointNumber,
            placeName: context.placeName,
            elapsedSeconds: context.elapsedSeconds,
            distanceMeters: context.distanceMeters,
            latitude: context.latitude,
            longitude: context.longitude,
            accuracy: context.accuracy,
            capturedAt: context.capturedAt,
            fileName: capturedFile.name || '',
            mimeType: 'image/jpeg',
            dataUrl: dataUrl
          });

          if (!isPhotoOwnerCurrent()) {
             return;
          }

          activeRunTripPhotoIds.push(photoId);
          saveActiveRunTripState();

          console.log(
            'RunTrip 사진 기록 저장 완료:',
            photoId,
            context
          );

          return;
        }

        if (
          pendingRunTripPhotoContext &&
          arrivalId !== null
        ) {
          const context = {
            ...pendingRunTripPhotoContext,
            capturedAt: capturedAt
          };

          const photoId =
            `runtrip-photo-${Date.now()}-${Math.random()
              .toString(36)
              .slice(2, 8)}`;

          await saveRunTripPhotoToDatabase({
            id: photoId,
            recordId: Number(arrivalId),
            sessionId: context.sessionId,
            activityType: 'runtrip',
            source: context.source,
            checkpointNumber: context.checkpointNumber,
            placeName: context.placeName,
            elapsedSeconds: context.elapsedSeconds,
            distanceMeters: context.distanceMeters,
            latitude: context.latitude,
            longitude: context.longitude,
            accuracy: context.accuracy,
            capturedAt: context.capturedAt,
            fileName: capturedFile.name || '',
            mimeType: 'image/jpeg',
            dataUrl: dataUrl
          });

          if (!isPhotoOwnerCurrent()) {
            return;
          }

                    // STEP 6-5-31-6-5 RunTrip 도착지 사진 연결
          const result = await frtSaveRecordChange(
            photoOwner,
            photoEpoch,
            records => {
              const target = records.find(
                item => String(item.id) === String(arrivalId)
              );

              if (!target) {
                throw new Error('도착 기록을 찾지 못했어요.');
              }

              const ids = Array.isArray(target.photoIds)
                ? target.photoIds
                : [];

              if (!ids.includes(photoId)) {
                target.photoIds = [...ids, photoId];
              }

              return records;
            }
          );

          if (!isPhotoOwnerCurrent()) return;

          if (!result.success) {
            throw result.error ||
              new Error('도착 사진 연결 실패');
          }

          if (!result.current) return;

          runRecords = result.records;
          renderRunRecords();
          renderRecordProfileFeed();

          console.log(
            'RunTrip 도착지 사진 기록 저장 완료:',
            photoId,
            context
          );

          return;
        }

        if (
          photoContext ||
          detailId == null ||
          selectedDetailRecord?.id !== detailId
        ) {
          return;
        }

        const photoId =
          `activity-photo-${Date.now()}-${Math.random()
            .toString(36)
            .slice(2, 8)}`;

        await saveRunTripPhotoToDatabase({
          id: photoId,
          recordId: Number(selectedDetailRecord.id),
          sessionId: null,
          activityType: getRecordActivityType(selectedDetailRecord),
          source: 'activity',
          checkpointNumber: null,
          placeName: '',
          elapsedSeconds: durationToSeconds(selectedDetailRecord.duration),
          distanceMeters: (Number(selectedDetailRecord.distance) || 0) * 1000,
          latitude: null,
          longitude: null,
          accuracy: null,
          capturedAt: capturedAt,
          fileName: capturedFile.name || '',
          mimeType: 'image/jpeg',
          dataUrl: dataUrl
        });

        if (!isPhotoOwnerCurrent()) {
         return;
        }

                // STEP 6-5-31-6-6 기존 기록 사진 연결
        const result = await frtSaveRecordChange(
          photoOwner,
          photoEpoch,
          records => {
            const target = records.find(
              item => String(item.id) === String(detailId)
            );

            if (!target) {
              throw new Error('사진을 연결할 기록이 없어요.');
            }

            const ids = Array.isArray(target.photoIds)
              ? target.photoIds
              : [];

            if (!ids.includes(photoId)) {
              target.photoIds = [...ids, photoId];
            }

            return records;
          }
        );

        if (!isPhotoOwnerCurrent()) return;

        if (!result.success) {
          throw result.error ||
            new Error('사진 연결 실패');
        }

        if (!result.current) return;

        runRecords = result.records;
        renderRunRecords();

        if (selectedDetailRecord?.id === detailId) {
          const saved = runRecords.find(
            item => String(item.id) === String(detailId)
          );

          selectedDetailRecord.photoIds =
            saved.photoIds.slice();

          renderRunTripMomentPhotos(selectedDetailRecord);
        }
      } catch (error) {
        console.error('사진 기록 저장 실패:', error);

        alert(
          '사진을 저장하지 못했어요. 다시 촬영해 주세요.'
        );
      } finally {
        isPhotoProcessing = false;

        if (pendingRunTripPhotoContext === photoContext) {
          pendingRunTripPhotoContext = null;
        }

        detailCameraInput.value = '';
      }
    }
  );
}

detailNumericPace.addEventListener('click', function () {
  if (detailNumericPace.dataset.showing === 'number') {
    detailPaceTitle.textContent = 'Pace Mood';
    detailNumericPace.textContent = detailNumericPace.dataset.emotionalPace;
    detailPaceHint.textContent = '터치하면 숫자 Pace로 바뀝니다';
    detailNumericPace.dataset.showing = 'emotional';
  } else {
    detailPaceTitle.textContent = 'Average Pace';
    detailNumericPace.textContent = detailNumericPace.dataset.numericPace;
    detailPaceHint.textContent = '터치하면 Pace Mood로 바뀝니다';
    detailNumericPace.dataset.showing = 'number';
  }
});
backToRecordsBtn.addEventListener(
  'click',
  function () {
    detailMapSection.classList.add(
      'hidden'
    );

    selectedDetailRecord = null;

    openAppPage('records');
  }
);
const profileFeedBtn = document.getElementById('profileFeedBtn');
const profileFeedScreen = document.getElementById('profileFeedScreen');
const backFromProfileFeedBtn = document.getElementById('backFromProfileFeedBtn');
const monthlyReportBtn = document.getElementById('monthlyReportBtn');
const runTripBtn = document.getElementById('runTripBtn');
const runTripPanel = document.getElementById('runTripPanel');
const backFromRunTripBtn = document.getElementById('backFromRunTripBtn');

const runTripWaypoints = document.getElementById('runTripWaypoints');
const runTripDestinationInput = document.getElementById(
  'runTripDestinationInput'
);
const runTripOriginInput = document.getElementById(
  'runTripOriginInput'
);

const useCurrentLocationBtn = document.getElementById(
  'useCurrentLocationBtn'
);
const addWaypointBtn = document.getElementById('addWaypointBtn');
const runTripReturnToggle = document.getElementById(
  'runTripReturnToggle'
);

const createRunTripBtn = document.getElementById('createRunTripBtn');
const runTripStatus = document.getElementById('runTripStatus');
const runTripOriginSearchResults = document.getElementById(
  'runTripOriginSearchResults'
);

const runTripDestinationSearchResults = document.getElementById(
  'runTripDestinationSearchResults'
);
const runTripSearchScreen = document.getElementById(
  'runTripSearchScreen'
);

const closeRunTripSearchBtn = document.getElementById(
  'closeRunTripSearchBtn'
);

const runTripSearchTitle = document.getElementById(
  'runTripSearchTitle'
);

const runTripSearchInput = document.getElementById(
  'runTripSearchInput'
);

const clearRunTripSearchBtn = document.getElementById(
  'clearRunTripSearchBtn'
);

const runTripSearchGuide = document.getElementById(
  'runTripSearchGuide'
);

const runTripSearchResults = document.getElementById(
  'runTripSearchResults'
);
const runTripSearchMapContainer = document.getElementById(
  'runTripSearchMap'
);
const runTripMapPlaceSheet =
  document.getElementById(
    'runTripMapPlaceSheet'
  );

const closeRunTripMapPlaceSheetBtn =
  document.getElementById(
    'closeRunTripMapPlaceSheetBtn'
  );

const runTripMapPlaceCategory =
  document.getElementById(
    'runTripMapPlaceCategory'
  );

const runTripMapPlaceName =
  document.getElementById(
    'runTripMapPlaceName'
  );

const runTripMapPlaceAddress =
  document.getElementById(
    'runTripMapPlaceAddress'
  );

const runTripMapPlaceBrand =
  document.getElementById(
    'runTripMapPlaceBrand'
  );

const setRunTripMapPlaceAsOriginBtn =
  document.getElementById(
    'setRunTripMapPlaceAsOriginBtn'
  );

const addRunTripMapPlaceAsWaypointBtn =
  document.getElementById(
    'addRunTripMapPlaceAsWaypointBtn'
  );

const setRunTripMapPlaceAsDestinationBtn =
  document.getElementById(
    'setRunTripMapPlaceAsDestinationBtn'
  );

let selectedRunTripMapPlace = null;
let runTripMapPlaceDetailRequestId = 0;
let runTripPlaceMoreController = null;
let runTripPlaceMoreVersion = 0;
let runTripPlaceMoreData = null;

function getRunTripPlaceMoreText(place) {
  const lang = String(
    place?.language || document.documentElement.lang || 'ko'
  ).toLowerCase().split('-')[0];

  const labels = {
    ko: {
      more: '더보기',
      less: '접기',
      loading: '정보를 불러오고 있어요…',
      phone: '연락처',
      hours: '일반 영업시간 · 현지 시간',
      noPhone: '등록된 연락처가 없어요.',
      noHours: '등록된 영업시간이 없어요.',
      unknown: '선택한 장소의 업장 정보를 확인하지 못했어요.',
      error: '정보를 불러오지 못했어요. 접었다가 다시 펼쳐 주세요.',
      note: '연락처와 영업시간은 실제와 다를 수 있어요. 방문 전 업장에 연락해 영업 여부를 확인해 주세요.'
    },
    en: {
      more: 'More',
      less: 'Less',
      loading: 'Loading…',
      phone: 'Phone',
      hours: 'Regular hours · local time',
      noPhone: 'No phone number listed.',
      noHours: 'No opening hours listed.',
      unknown: 'Business details could not be identified for this place.',
      error: 'Could not load details. Close and reopen to retry.',
      note: 'Contact details and hours may be outdated. Contact the business before visiting to confirm it is operating.'
    },
    ja: {
      more: '詳細',
      less: '閉じる',
      loading: '読み込み中…',
      phone: '電話番号',
      hours: '通常の営業時間 · 現地時間',
      noPhone: '電話番号は未登録です。',
      noHours: '営業時間は未登録です。',
      unknown: 'この場所の店舗情報を確認できませんでした。',
      error: '取得できませんでした。閉じてから再度開いてください。',
      note: '連絡先や営業時間は実際と異なる場合があります。訪問前に店舗へ連絡し、営業状況をご確認ください。'
    },
    de: {
      more: 'Mehr',
      less: 'Weniger',
      loading: 'Wird geladen…',
      phone: 'Telefon',
      hours: 'Reguläre Öffnungszeiten · Ortszeit',
      noPhone: 'Keine Telefonnummer hinterlegt.',
      noHours: 'Keine Öffnungszeiten hinterlegt.',
      unknown: 'Der Betrieb an diesem Ort konnte nicht zugeordnet werden.',
      error: 'Laden fehlgeschlagen. Zum Wiederholen schließen und erneut öffnen.',
      note: 'Kontaktdaten und Öffnungszeiten können veraltet sein. Bitte kontaktieren Sie den Betrieb vor Ihrem Besuch, um den Betriebsstatus zu prüfen.'
    }
  };

  return {
    lang: labels[lang] ? lang : 'en',
    ...(labels[lang] || labels.en)
  };
}

function resetRunTripPlaceMore(place) {
  runTripPlaceMoreVersion++;
  runTripPlaceMoreController?.abort();
  runTripPlaceMoreController = null;
  runTripPlaceMoreData = null;

  const button = document.getElementById('runTripPlaceMoreBtn');
  const panel = document.getElementById('runTripPlaceMorePanel');

  button.textContent = getRunTripPlaceMoreText(place).more;
  button.setAttribute('aria-expanded', 'false');
  button.disabled = !place || place.mapDetailsState === 'loading';

  panel.hidden = true;
  panel.replaceChildren();

  runTripMapPlaceSheet.classList.remove('more-open');
}

function renderRunTripPlaceMore(text, data, message = '') {
  const panel = document.getElementById('runTripPlaceMorePanel');
  panel.replaceChildren();

  function paragraph(value, className = '') {
    const p = document.createElement('p');
    p.textContent = value;
    p.className = className;
    panel.appendChild(p);
    return p;
  }

  if (message) {
    paragraph(message);
  }

  if (data) {
    paragraph(text.phone, 'place-more-label');

    const phone = String(data.phone || '').trim();
    const dial = String(data.dialPhone || phone)
      .replace(/[^+\d]/g, '');

    if (phone && /^\+?\d+$/.test(dial)) {
      const link = document.createElement('a');
      link.href = `tel:${dial}`;
      link.textContent = phone;
      panel.appendChild(link);
    } else {
      paragraph(phone || text.noPhone);
    }

    paragraph(text.hours, 'place-more-label');

    const hours = Array.isArray(data.weekdayHours)
      ? data.weekdayHours
      : [];

    if (hours.length) {
      hours.forEach(line => paragraph(line));
    } else {
      paragraph(text.noHours);
    }
  }

  paragraph(text.note, 'place-more-note');
}

async function toggleRunTripPlaceMore() {
  const place = selectedRunTripMapPlace;
  if (!place) return;

  const button = document.getElementById('runTripPlaceMoreBtn');
  const panel = document.getElementById('runTripPlaceMorePanel');
  const text = getRunTripPlaceMoreText(place);

  const expanded =
    button.getAttribute('aria-expanded') !== 'true';

  const version = ++runTripPlaceMoreVersion;

  runTripPlaceMoreController?.abort();
  runTripPlaceMoreController = null;

  button.setAttribute('aria-expanded', String(expanded));
  button.textContent = expanded ? text.less : text.more;
  panel.hidden = !expanded;

  runTripMapPlaceSheet.classList.toggle('more-open', expanded);

  if (!expanded) return;

  if (runTripPlaceMoreData) {
    renderRunTripPlaceMore(text, runTripPlaceMoreData);
    return;
  }

  // 주소 ID 대신 실제로 선택·매칭된 매장의 ID를 사용한다.
  const representative = getRunTripCafeRepresentative(place);
  const placeId =
    representative?.placeId ||
    place.matchedGooglePlaceId ||
    '';

  if (!placeId) {
    renderRunTripPlaceMore(text, null, text.unknown);
    return;
  }

  renderRunTripPlaceMore(text, null, text.loading);

  const controller = new AbortController();
  runTripPlaceMoreController = controller;

  const timer = setTimeout(() => controller.abort(), 10000);

  try {
    const url = new URL(
      getReverseGeocodeUrl(place.latitude, place.longitude),
      window.location.href
    );

    url.search = '';
    url.searchParams.set('mode', 'details');
    url.searchParams.set('placeId', placeId);
    url.searchParams.set('language', text.lang);

    const response = await fetch(url, {
      signal: controller.signal
    });

    if (!response.ok) {
      throw new Error('Details unavailable');
    }

    const data = await response.json();

    if (data.placeId !== placeId) {
      throw new Error('Place ID mismatch');
    }

    // 다른 매장을 선택하거나 접은 뒤 도착한 응답은 무시한다.
    if (
      version !== runTripPlaceMoreVersion ||
      selectedRunTripMapPlace !== place
    ) {
      return;
    }

    runTripPlaceMoreData = data;
    renderRunTripPlaceMore(text, data);
  } catch {
    if (
      version !== runTripPlaceMoreVersion ||
      selectedRunTripMapPlace !== place
    ) {
      return;
    }

    renderRunTripPlaceMore(text, null, text.error);
  } finally {
    clearTimeout(timer);

    if (runTripPlaceMoreController === controller) {
      runTripPlaceMoreController = null;
    }
  }
}

document.getElementById('runTripPlaceMoreBtn')
  .addEventListener('click', toggleRunTripPlaceMore);

function hideRunTripMapPlaceSheet() {
  resetRunTripPlaceMore(null);
  selectedRunTripMapPlace = null;
  runTripMapPlaceDetailRequestId++;

  runTripMapPlaceSheet.classList.add(
    'hidden'
  );
}
function selectRunTripNearbyPlace(candidate, parentPlace) {
  if (selectedRunTripMapPlace !== parentPlace) return;

  const name = cleanRunTripMapPlaceText(
    candidate?.displayName?.text
  );
  const address = cleanRunTripMapPlaceText(
    candidate?.formattedAddress
  );
  const latitude = candidate?.location?.latitude;
  const longitude = candidate?.location?.longitude;

  if (
    !candidate?.id ||
    !name ||
    !address ||
    !Number.isFinite(latitude) ||
    !Number.isFinite(longitude) ||
    Math.abs(latitude) > 90 ||
    Math.abs(longitude) > 180
  ) {
    return;
  }

  // 명시적으로 선택한 매장의 이름·주소·좌표를 함께 사용한다.
  const selectedPlace = {
    id: candidate.id,
    googlePlaceId: candidate.id,
    matchedGooglePlaceId: candidate.id,
    name,
    displayName: name,
    primaryText: name,
    address,
    secondaryText: address,
    roadAddress: '',
    lotAddress: '',
    latitude,
    longitude,
    category: cleanRunTripMapPlaceText(
      candidate.primaryTypeDisplayName?.text
    ),
    brand: '',
    source: 'google-places-nearby',
    nameSource: 'google-places',
    addressSource: 'google-places',
    language: parentPlace.language || '',
    isMapPoi: true,
    nearbyPlaces: [],
    nearbyStatus: 'selected',
    mapDetailsState: 'ready',
  };

  runTripMapPlaceDetailRequestId++;
  showRunTripMapPlaceSheet(selectedPlace);
}
function renderRunTripNearbyPlaces(place) {
  let container = document.getElementById(
    'runTripNearbyPlaces'
  );

  if (!container) {
    container = document.createElement('div');
    container.id = 'runTripNearbyPlaces';

    runTripMapPlaceBrand.insertAdjacentElement(
      'afterend',
      container
    );
  }

  container.replaceChildren();
  container.hidden = true;

  if (
    place.mapDetailsState !== 'ready' ||
    !Array.isArray(place.nearbyPlaces)
  ) {
    return;
  }

  const seenIds = new Set();

  const candidates = place.nearbyPlaces.filter((candidate) => {
    const id = candidate?.id;
    const location = candidate?.location;

    if (
      !id ||
      seenIds.has(id) ||
      !cleanRunTripMapPlaceText(candidate?.displayName?.text) ||
      !cleanRunTripMapPlaceText(candidate?.formattedAddress) ||
      !Number.isFinite(location?.latitude) ||
      !Number.isFinite(location?.longitude) ||
      Math.abs(location.latitude) > 90 ||
      Math.abs(location.longitude) > 180
    ) {
      return false;
    }

    seenIds.add(id);
    return true;
  });

  if (!candidates.length) return;

  const language = String(
    place.language || document.documentElement.lang || 'ko'
  ).toLowerCase().split('-')[0];

      const labels = {
    ko: {
      show: '주변 장소 보기',
      hide: '주변 장소 접기',
      note: '주변 검색 결과예요. 선택한 지점이나 건물 내부의 장소와 다를 수 있어요.'
    },
    en: {
      show: 'Show nearby places',
      hide: 'Hide nearby places',
      note: 'Nearby results may be outside the selected location or building.'
    },
    ja: {
      show: '周辺の場所を表示',
      hide: '周辺の場所を非表示',
      note: '周辺の検索結果です。選択した地点や建物内の場所とは限りません。'
    },
    de: {
      show: 'Orte in der Nähe anzeigen',
      hide: 'Orte in der Nähe ausblenden',
      note: 'Suchergebnisse in der Nähe können außerhalb des gewählten Standorts oder Gebäudes liegen.'
    }
  };

  const text = labels[language] || labels.en;

  const toggle = document.createElement('button');
  toggle.type = 'button';
  toggle.textContent = text.show;
  toggle.setAttribute('aria-expanded', 'false');
  toggle.setAttribute('aria-controls', 'runTripNearbyPlacesPanel');
  toggle.style.cssText =
    'display:block;width:100%;margin:12px 0 8px;padding:12px;' +
    'border:1px solid #cbd5e1;border-radius:12px;' +
    'background:#fff;color:#0f766e;text-align:start;' +
    'font:inherit;font-weight:700;cursor:pointer;';

  const panel = document.createElement('div');
  panel.id = 'runTripNearbyPlacesPanel';
  panel.hidden = true;

  const note = document.createElement('p');
  note.textContent = text.note;
  note.style.cssText =
    'margin:0 0 8px;font-size:12px;color:#475569;';

  const list = document.createElement('div');
  list.style.cssText =
    'max-height:180px;overflow-y:auto;overscroll-behavior:contain;';

  toggle.addEventListener('click', () => {
    if (selectedRunTripMapPlace !== place) return;

    const expanded =
      toggle.getAttribute('aria-expanded') !== 'true';

    toggle.setAttribute('aria-expanded', String(expanded));
    toggle.textContent = expanded ? text.hide : text.show;
    panel.hidden = !expanded;
  });

  candidates.forEach((candidate) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.style.cssText =
      'display:block;width:100%;margin:0 0 8px;padding:12px;' +
      'border:1px solid #cbd5e1;border-radius:12px;' +
      'background:#f8fafc;color:#0f172a;text-align:start;' +
      'font:inherit;cursor:pointer;white-space:normal;';

    const name = document.createElement('strong');
    name.textContent = cleanRunTripMapPlaceText(
      candidate.displayName.text
    );
    name.style.cssText =
      'display:block;font-size:15px;overflow-wrap:anywhere;';

    const address = document.createElement('span');
    address.textContent = cleanRunTripMapPlaceText(
      candidate.formattedAddress
    );
    address.style.cssText =
      'display:block;margin-top:4px;font-size:12px;' +
      'color:#475569;overflow-wrap:anywhere;';

    button.append(name, address);

    button.addEventListener('click', () => {
      selectRunTripNearbyPlace(candidate, place);
    });

    list.appendChild(button);
  });

    panel.append(note, list);
  container.append(toggle, panel);

  // 건물 안의 역 후보 다음에 주변 후보 버튼을 배치한다.
  const stationContainer = document.getElementById(
    'runTripBuildingStations'
  );

  if (stationContainer) {
    stationContainer.insertAdjacentElement('afterend', container);
  }

  container.hidden = false;
}
function renderRunTripBuildingStations(place) {
  let container = document.getElementById('runTripBuildingStations');

  if (!container) {
    container = document.createElement('div');
    container.id = 'runTripBuildingStations';
    runTripMapPlaceBrand.insertAdjacentElement('afterend', container);
  }

  container.replaceChildren();
  container.hidden = true;

  const stations = place.buildingStations;

  if (
    place.source !== 'map-coordinate' ||
    !Array.isArray(stations) ||
    stations.length === 0
  ) return;

  const language = String(
    place.language || document.documentElement.lang || 'ko'
  ).toLowerCase().split('-')[0];

  const labels = {
    ko: '건물 경계 안에서 확인된 역',
    en: 'Stations within the building outline',
    ja: '建物の輪郭内で確認された駅',
    de: 'Stationen innerhalb des Gebäudeumrisses'
  };

  const heading = document.createElement('p');
  heading.textContent = labels[language] || labels.en;
  heading.style.cssText =
    'margin:12px 0 8px;font-size:14px;font-weight:700;color:#0f766e;';

  const list = document.createElement('div');
  list.style.cssText = 'max-height:140px;overflow-y:auto;';

  for (const station of stations) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = station.name;
    button.style.cssText =
      'display:block;width:100%;margin:0 0 8px;padding:12px;' +
      'border:1px solid #cbd5e1;border-radius:12px;' +
      'background:#f8fafc;color:#0f172a;text-align:start;' +
      'font:inherit;cursor:pointer;white-space:normal;';

    button.addEventListener('click', () => {
      if (selectedRunTripMapPlace !== place) return;

      const selected = {
        ...station,
        language: place.language || ''
      };

      showRunTripMapPlaceSheet(selected);
      loadRunTripMapPlaceDetails(selected);
    });

    list.appendChild(button);
  }

  container.append(heading, list);
  container.hidden = false;
}
function showRunTripMapPlaceSheet(place) {
  if (!place) {
    hideRunTripMapPlaceSheet();
    return;
  }

    selectedRunTripMapPlace = place;
    resetRunTripPlaceMore(place);
    renderRunTripBuildingStations(place);

  const isSearchScreenOpen =
    !runTripSearchScreen.classList.contains(
      'hidden'
    );

  const isRunningInformationOnly =
    !isSearchScreenOpen &&
    currentAppPage === 'running';

  const isBottomNavigationVisible =
    !appBottomNavigation.classList.contains(
      'hidden'
    );

  runTripMapPlaceSheet.classList.toggle(
    'info-only',
    isRunningInformationOnly
  );

  runTripMapPlaceSheet.classList.toggle(
    'above-app-navigation',
    !isSearchScreenOpen &&
      isBottomNavigationVisible
  );

  const representative = getRunTripCafeRepresentative(place);

  runTripMapPlaceName.textContent =
    representative?.name || place.name || '선택한 장소';

    const categoryLanguage = String(
    place.language || document.documentElement.lang || 'ko'
  ).toLowerCase().split('-')[0];

  const stationLabels = {
    ko: '역',
    en: 'Station',
    ja: '駅',
    de: 'Bahnhof'
  };

  runTripMapPlaceCategory.textContent =
    place.category === 'station'
      ? (stationLabels[categoryLanguage] || stationLabels.en)
      : (representative?.category || place.category || '장소');

  const displayedName = cleanRunTripMapPlaceText(
    representative?.name || place.name
  );

  const displayedAddress =
    cleanRunTripMapPlaceText(place.address);

  const isDuplicateAddress =
    place.mapDetailsState === 'ready' &&
    Boolean(displayedAddress) &&
    displayedName === displayedAddress;

  runTripMapPlaceAddress.textContent =
    displayedAddress ||
    '상세 주소를 확인하고 있어요.';

  runTripMapPlaceAddress.classList.toggle(
    'hidden',
    isDuplicateAddress
  );

    const brand = representative
     ? ''
     : String(place.brand || '').trim();

  if (brand) {
    runTripMapPlaceBrand.textContent =
      `브랜드 · ${brand}`;

    runTripMapPlaceBrand.classList.remove(
      'hidden'
    );
  } else {
    runTripMapPlaceBrand.textContent = '';

    runTripMapPlaceBrand.classList.add(
      'hidden'
    );
  }

    runTripMapPlaceSheet.classList.remove(
    'hidden'
  );

      renderRunTripNearbyPlaces(place);

  if (!isRunningInformationOnly) {
    updateRunTripMapPlaceActionState();
  }
}
function findRunTripEmptyWaypointInput() {
  const inputs = Array.from(
    runTripWaypoints.querySelectorAll(
      '.runtrip-waypoint-input'
    )
  );

  return inputs.find(function (input) {
    return !input.runTripPlace;
  }) || null;
}
function updateRunTripMapPlaceActionState() {
  const place = selectedRunTripMapPlace;

  const isReady =
    place?.mapDetailsState === 'ready' &&
    Boolean(getRunTripPlaceLatLng(place)) &&
    Boolean(cleanRunTripMapPlaceText(place.address));

  const hasEmptyWaypoint =
    Boolean(findRunTripEmptyWaypointInput());

  const waypointLimitReached =
    !hasEmptyWaypoint &&
    runTripWaypointCount >= MAX_RUNTRIP_WAYPOINTS;

  const buttonStates = [
    [setRunTripMapPlaceAsOriginBtn, !isReady],
    [
      addRunTripMapPlaceAsWaypointBtn,
      !isReady || waypointLimitReached
    ],
    [setRunTripMapPlaceAsDestinationBtn, !isReady]
  ];

  buttonStates.forEach(function ([button, disabled]) {
    button.disabled = disabled;
    button.setAttribute(
      'aria-disabled',
      String(disabled)
    );
  });

  addRunTripMapPlaceAsWaypointBtn.title =
    !isReady
      ? '주소 조회가 완료된 후 선택할 수 있어요.'
      : waypointLimitReached
        ? '경유지는 최대 3개까지 추가할 수 있어요.'
        : '선택한 장소를 경유지로 추가';
}

function finishRunTripMapPlaceSelection(
  statusMessage
) {
  hideRunTripMapPlaceSheet();
  closeRunTripSearchScreen();

  updateRunTripCreateButton();
  renderRunTripMapPreview();

  runTripStatus.textContent =
    statusMessage;
}
function cleanRunTripMapPlaceText(value) {
  return String(value || '')
    .replace(/\\u200B/gi, '')
    .replace(/\\n/g, ' ')
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizeRunTripMapPlaceName(value) {
  return cleanRunTripMapPlaceText(value)
    .normalize('NFKC')
    .toLocaleLowerCase()
    .replace(/[^\p{L}\p{N}]/gu, '');
}
function selectBestRunTripMapboxPlace(
  features,
  fallbackPlace
) {
  if (
    !Array.isArray(features) ||
    features.length === 0
  ) {
    return null;
  }

  const targetName =
    normalizeRunTripMapPlaceName(
      fallbackPlace?.name
    );

  const exactMatch =
    features.find(function (feature) {
      const featureName =
        normalizeRunTripMapPlaceName(
          feature?.properties?.name
        );

      return (
        featureName &&
        targetName &&
        featureName === targetName
      );
    });

  if (exactMatch) {
    return exactMatch;
  }

  const safePartialMatch =
    features.find(function (feature) {
      const featureName =
        normalizeRunTripMapPlaceName(
          feature?.properties?.name
        );

      return (
        featureName &&
        targetName &&
        targetName.includes(featureName)
      );
    });

  if (safePartialMatch) {
    return safePartialMatch;
  }

  return (
    features.find(function (feature) {
      return (
        feature?.properties?.feature_type ===
        'address'
      );
    }) ||
    null
  );
}
function convertMapboxFeatureToRunTripPlace(
  feature,
  fallbackPlace
) {
  const properties =
    feature?.properties || {};

  let coordinates = [
    fallbackPlace.longitude,
    fallbackPlace.latitude,
  ];

  if (
    properties?.coordinates?.longitude != null &&
    properties?.coordinates?.latitude != null
  ) {
    coordinates = [
      Number(properties.coordinates.longitude),
      Number(properties.coordinates.latitude),
    ];
  } else if (
    feature?.geometry?.type === 'Point' &&
    Array.isArray(
      feature.geometry.coordinates
    )
  ) {
    coordinates =
      feature.geometry.coordinates;
  }

  const category = Array.isArray(
    properties.poi_category
  )
    ? properties.poi_category[0]
    : properties.poi_category;

  const brand = Array.isArray(
    properties.brand
  )
    ? properties.brand.join(', ')
    : properties.brand;

  const address =
    cleanRunTripMapPlaceText(
      properties.full_address ||
      properties.address ||
      properties.place_formatted ||
      fallbackPlace.address
    );

    const isAddressFeature =
      properties.feature_type === 'address';

    const isMapCoordinatePlace =
  fallbackPlace?.source ===
  'map-coordinate';

    const name =
      cleanRunTripMapPlaceText(
        isAddressFeature &&
        !isMapCoordinatePlace
          ? fallbackPlace.name
          : (
           properties.name ||
           properties.full_address ||
           properties.address ||
           fallbackPlace.name
        )
  );

  return {
    ...fallbackPlace,

    id:
      properties.mapbox_id ||
      fallbackPlace.id,

    mapboxPlaceId:
      properties.mapbox_id ||
      fallbackPlace.mapboxPlaceId,

    name,
    displayName: name,
    primaryText: name,

    address,
    secondaryText: address,

    latitude: Number(coordinates[1]),
    longitude: Number(coordinates[0]),

        category:
      cleanRunTripMapPlaceText(
        isAddressFeature
          ? fallbackPlace.category
          : (
              category ||
              fallbackPlace.category
            )
      ),

    brand:
      cleanRunTripMapPlaceText(
        isAddressFeature
          ? fallbackPlace.brand
          : (
              brand ||
              fallbackPlace.brand
            )
      ),

    source: 'mapbox-search-box',
  };
}
// 실제 카페 데이터만 보관한다. 기존 대표 이름 처리와 별개다.
const runTripCafeIconPlaces = new Map();
const runTripCafeIconMapStates = new WeakMap();
const runTripCafeAutoLoadStates = new WeakMap();
// 편의점 자동 표시용 데이터와 지도 상태
const runTripConveniencePlaces = new Map();
const runTripConvenienceAutoLoadStates = new WeakMap();
const runTripConvenienceMapStates = new WeakMap();

const RUNTRIP_CONVENIENCE_SOURCE =
  'freeruntrip-convenience-places';

const RUNTRIP_CONVENIENCE_LAYER =
  'freeruntrip-convenience-icons';

const RUNTRIP_CONVENIENCE_IMAGE =
  'freeruntrip-convenience-shop';

// Google 조회 결과 중 편의점만 보관한다.
function collectRunTripConveniencePlaces(candidates) {
  if (!Array.isArray(candidates)) return;

  for (const candidate of candidates) {
    const types = Array.isArray(candidate?.types)
      ? candidate.types
      : [];

    if (!types.includes('convenience_store')) {
      continue;
    }

    const id = typeof candidate.id === 'string'
      ? candidate.id.trim()
      : '';

    const name = cleanRunTripMapPlaceText(
      candidate.displayName?.text
    );

    const address = cleanRunTripMapPlaceText(
      candidate.formattedAddress
    );

    const latitude = candidate.location?.latitude;
    const longitude = candidate.location?.longitude;

    if (
      !id ||
      !name ||
      !address ||
      name.normalize('NFC') === address.normalize('NFC') ||
      !Number.isFinite(latitude) ||
      !Number.isFinite(longitude) ||
      Math.abs(latitude) > 90 ||
      Math.abs(longitude) > 180
    ) {
      continue;
    }

    // 같은 장소 ID는 갱신하고, 같은 주소의 다른 매장은 유지한다.
    runTripConveniencePlaces.set(id, {
      id,
      googlePlaceId: id,
      name,
      address,
      latitude,
      longitude,
      category: cleanRunTripMapPlaceText(
        candidate.primaryTypeDisplayName?.text
      ) || 'convenience_store',
      types: [...types],
    });
  }
}

// 청회색 원 안에 흰색 가게 모양 아이콘을 만든다.
function createRunTripConvenienceImage() {
  const canvas = document.createElement('canvas');

  canvas.width = 40;
  canvas.height = 40;

  const ctx = canvas.getContext('2d');

  ctx.scale(2, 2);

  // 원형 배경
  ctx.fillStyle = '#536f80';
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1;

  ctx.beginPath();
  ctx.arc(10, 10, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // 가게 본체
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(5.5, 9, 9, 6);

  // 가게 차양
  ctx.beginPath();
  ctx.moveTo(5, 8.5);
  ctx.lineTo(6.5, 5.5);
  ctx.lineTo(13.5, 5.5);
  ctx.lineTo(15, 8.5);
  ctx.closePath();
  ctx.fill();

  // 창문과 출입문
  ctx.fillStyle = '#536f80';
  ctx.fillRect(7, 10.5, 2, 2);
  ctx.fillRect(11, 10.5, 2, 4.5);

  return ctx.getImageData(0, 0, 40, 40);
}
function initializeRunTripConvenienceAutoLoad(mapInstance) {
  if (
    !mapInstance ||
    runTripConvenienceAutoLoadStates.has(mapInstance)
  ) {
    return;
  }

  const state = {
    timer: null,
    controller: null,
    removed: false,
    lastAttemptAt: 0,
    cache: new Map(),
  };

  runTripConvenienceAutoLoadStates.set(mapInstance, state);

  const cancel = () => {
    clearTimeout(state.timer);
    state.controller?.abort();
    state.controller = null;
  };

  const load = async () => {
    const container = mapInstance.getContainer();

    if (
      state.removed ||
      mapInstance.isMoving() ||
      mapInstance.getZoom() < 15 ||
      !mapInstance.isStyleLoaded() ||
      !container.getClientRects().length ||
      !container.clientWidth ||
      !container.clientHeight
    ) {
      return;
    }

    const center = mapInstance.getCenter().wrap();
    const bounds = mapInstance.getBounds();

    if (!bounds) return;

    const corners = [
      bounds.getNorthEast(),
      bounds.getNorthWest(),
      bounds.getSouthEast(),
      bounds.getSouthWest(),
    ];

    const distance = Math.max(
      ...corners.map(point => center.distanceTo(point))
    );

    if (!Number.isFinite(distance)) return;

    const radius = Math.min(
      1000,
      Math.max(100, Math.ceil(distance / 50) * 50 + 50)
    );

    const url = new URL(
      getReverseGeocodeUrl(
        Number(center.lat.toFixed(4)),
        Number(center.lng.toFixed(4))
      ),
      window.location.href
    );

    url.searchParams.set('mode', 'convenience-stores');
    url.searchParams.set('radius', String(radius));

    const key = url.toString();
    const cachedAt = state.cache.get(key);

    if (
      cachedAt !== undefined &&
      Date.now() - cachedAt < 120000
    ) {
      return;
    }

    const controller = new AbortController();

    state.controller = controller;
    state.lastAttemptAt = Date.now();

    const timeoutId = setTimeout(
      () => controller.abort(),
      8000
    );

    try {
      const response = await fetch(url, {
        signal: controller.signal,
      });

      const data = await response.json();

      if (
        state.removed ||
        controller.signal.aborted
      ) {
        return;
      }

      if (
        !response.ok ||
        data.mode !== 'convenience-stores' ||
        !['ok', 'empty'].includes(data.status) ||
        !Array.isArray(data.places)
      ) {
        throw new Error(
          `Convenience lookup failed (${response.status})`
        );
      }

      state.cache.delete(key);
      state.cache.set(key, Date.now());

      while (state.cache.size > 24) {
        state.cache.delete(
          state.cache.keys().next().value
        );
      }

      collectRunTripConveniencePlaces(data.places);

      syncRunTripConvenienceIcons(
        freeRunTripMapboxMainMap
      );

      syncRunTripConvenienceIcons(
        freeRunTripMapboxSearchMap
      );
    } catch (error) {
      if (
        !controller.signal.aborted &&
        !state.removed
      ) {
        console.warn(
          '편의점 자동 조회를 완료하지 못했어요.',
          error
        );
      }
    } finally {
      clearTimeout(timeoutId);

      if (state.controller === controller) {
        state.controller = null;
      }
    }
  };

  const schedule = () => {
    if (state.removed) return;

    clearTimeout(state.timer);

    const delay = Math.max(
      650,
      state.lastAttemptAt + 5000 - Date.now()
    );

    state.timer = setTimeout(load, delay);
  };

  mapInstance.on('movestart', cancel);
  mapInstance.on('moveend', schedule);
  mapInstance.on('resize', schedule);
  mapInstance.on('style.load', schedule);
  mapInstance.once('idle', schedule);

  mapInstance.once('remove', () => {
    state.removed = true;
    cancel();

    mapInstance.off('movestart', cancel);
    mapInstance.off('moveend', schedule);
    mapInstance.off('resize', schedule);
    mapInstance.off('style.load', schedule);
    mapInstance.off('idle', schedule);

    runTripConvenienceAutoLoadStates.delete(mapInstance);
  });

  schedule();
}

function syncRunTripConvenienceIcons(mapInstance) {
  if (!mapInstance) return;

  initializeRunTripConvenienceAutoLoad(mapInstance);

  let state = runTripConvenienceMapStates.get(mapInstance);

  if (!state) {
    state = {
      signature: '',
      warned: false,
    };

    runTripConvenienceMapStates.set(mapInstance, state);

    const refresh = () => {
      syncRunTripConvenienceIcons(mapInstance);
    };

    const reset = () => {
      state.signature = '';
      state.warned = false;
    };

    mapInstance.on('idle', refresh);
    mapInstance.on('style.load', reset);

    mapInstance.once('remove', () => {
      mapInstance.off('idle', refresh);
      mapInstance.off('style.load', reset);
      runTripConvenienceMapStates.delete(mapInstance);
    });
  }

  if (!mapInstance.isStyleLoaded()) return;

  if (
    !runTripConveniencePlaces.size &&
    !mapInstance.getSource(RUNTRIP_CONVENIENCE_SOURCE)
  ) {
    return;
  }

  try {
    if (!mapInstance.hasImage(RUNTRIP_CONVENIENCE_IMAGE)) {
      mapInstance.addImage(
        RUNTRIP_CONVENIENCE_IMAGE,
        createRunTripConvenienceImage(),
        { pixelRatio: 2 }
      );
    }

    const features = [
      ...runTripConveniencePlaces.values(),
    ].map(place => ({
      type: 'Feature',
      id: place.id,
      properties: {
        convenienceId: place.id,
        name: place.name,
      },
      geometry: {
        type: 'Point',
        coordinates: [
          place.longitude,
          place.latitude,
        ],
      },
    }));

    const data = {
      type: 'FeatureCollection',
      features,
    };

    const signature = JSON.stringify(features);

    const source = mapInstance.getSource(
      RUNTRIP_CONVENIENCE_SOURCE
    );

    if (!source) {
      mapInstance.addSource(
        RUNTRIP_CONVENIENCE_SOURCE,
        {
          type: 'geojson',
          data,
        }
      );
    } else if (signature !== state.signature) {
      source.setData(data);
    }

    if (!mapInstance.getLayer(RUNTRIP_CONVENIENCE_LAYER)) {
      mapInstance.addLayer({
        id: RUNTRIP_CONVENIENCE_LAYER,
        type: 'symbol',
        source: RUNTRIP_CONVENIENCE_SOURCE,
        slot: 'top',
        minzoom: 15,
        layout: {
          'icon-image': RUNTRIP_CONVENIENCE_IMAGE,
          'icon-size': 1,
          'icon-allow-overlap': true,
          'icon-ignore-placement': true,
          'text-field': ['get', 'name'],
          'text-font': [
            'Open Sans Semibold',
            'Arial Unicode MS Regular',
          ],
          'text-size': 12,
          'text-anchor': 'top',
          'text-offset': [0, 1.1],
          'text-justify': 'center',
          'text-max-width': 10,
          'text-line-height': 1.2,
          'text-padding': 3,
          'text-allow-overlap': false,
          'text-ignore-placement': false,
          'text-optional': true,
        },
        paint: {
          'icon-emissive-strength': 0.9,
          'text-color': '#536f80',
          'text-halo-color': '#ffffff',
          'text-halo-width': 1,
          'text-emissive-strength': 0.9,
        },
      });
    }

    state.signature = signature;
    state.warned = false;
  } catch (error) {
    if (!state.warned) {
      console.warn(
        '편의점 아이콘 표시를 완료하지 못했어요.',
        error
      );

      state.warned = true;
    }
  }
}
// 술집 자동 표시용 유형과 지도 상태
const RUNTRIP_BAR_TYPES = new Set([
  'bar',
  'pub',
  'wine_bar',
  'bar_and_grill',
  'cocktail_bar',
  'beer_garden',
  'brewpub',
  'sports_bar',
  'irish_pub',
  'lounge_bar',
  'gastropub',
  'japanese_izakaya_restaurant',
]);

const runTripBarPlaces = new Map();
const runTripBarAutoLoadStates = new WeakMap();
const runTripBarMapStates = new WeakMap();

const RUNTRIP_BAR_SOURCE = 'freeruntrip-bar-places';
const RUNTRIP_BAR_LAYER = 'freeruntrip-bar-icons';
const RUNTRIP_BAR_IMAGE = 'freeruntrip-bar-shop';

// 화면에 표시된 기존 지도 POI를 확인한다.
function getRunTripVisibleBasePois(mapInstance) {
  return mapInstance.queryRenderedFeatures().filter(feature =>
    feature.layer?.type === 'symbol' &&
    feature.geometry?.type === 'Point' &&
    !String(feature.source || '').startsWith('freeruntrip-') &&
    !String(feature.layer?.id || '').startsWith('freeruntrip-') &&
    !feature.properties?.cafeId &&
    !feature.properties?.convenienceId &&
    !feature.properties?.barId
  );
}

// 이름이 같고 좌표가 가까운 기존 POI가 있는지 확인한다.
function hasRunTripBarBasePoi(place, features) {
  const normalize = value => String(value || '')
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]/gu, '');

  const name = normalize(place.name);

  if (!name) return false;

  return features.some(feature => {
    const properties = feature.properties || {};

    const names = [
      properties.name,
      properties.name_ko,
      properties.name_en,
      properties.name_ja,
      properties.name_de,
      properties.name_local,
      properties.name_script,
      properties.text,
      properties.label,
    ];

    if (!names.some(value => normalize(value) === name)) {
      return false;
    }

    const [longitude, latitude] = feature.geometry.coordinates;

    return (
      Number.isFinite(longitude) &&
      Number.isFinite(latitude) &&
      calculateDistance(
        place.latitude,
        place.longitude,
        latitude,
        longitude
      ) <= 35
    );
  });
}

// Google 조회 결과 중 술집 유형만 보관한다.
function collectRunTripBarPlaces(candidates) {
  if (!Array.isArray(candidates)) return;

  for (const candidate of candidates) {
    const types = Array.isArray(candidate?.types)
      ? candidate.types
      : [];

    if (!RUNTRIP_BAR_TYPES.has(candidate.primaryType)) {
        continue;
    }

    const id = typeof candidate.id === 'string'
      ? candidate.id.trim()
      : '';

    const name = cleanRunTripMapPlaceText(
      candidate.displayName?.text
    );

    const address = cleanRunTripMapPlaceText(
      candidate.formattedAddress
    );

    const latitude = candidate.location?.latitude;
    const longitude = candidate.location?.longitude;

    if (
      !id ||
      !name ||
      !address ||
      name.normalize('NFC') === address.normalize('NFC') ||
      !Number.isFinite(latitude) ||
      !Number.isFinite(longitude) ||
      Math.abs(latitude) > 90 ||
      Math.abs(longitude) > 180
    ) {
      continue;
    }

    runTripBarPlaces.set(id, {
      id,
      googlePlaceId: id,
      name,
      address,
      latitude,
      longitude,
      category: cleanRunTripMapPlaceText(
        candidate.primaryTypeDisplayName?.text
      ) || 'bar',
      types: [...types],
    });
  }
}

// 보라색 원 안에 흰색 맥주잔 아이콘을 만든다.
function createRunTripBarImage() {
  const canvas = document.createElement('canvas');
  canvas.width = 40;
  canvas.height = 40;

  const ctx = canvas.getContext('2d');
  ctx.scale(2, 2);

  // 원형 배경
  ctx.fillStyle = '#80608f';
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(10, 10, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // 손잡이
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(13, 8);
  ctx.lineTo(16, 8);
  ctx.lineTo(16, 12);
  ctx.lineTo(13, 12);
  ctx.stroke();

  // 맥주잔 본체와 거품
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(5.5, 7, 8, 8.5);
  ctx.beginPath();
  ctx.arc(7, 6.5, 2, 0, Math.PI * 2);
  ctx.arc(10, 6, 2, 0, Math.PI * 2);
  ctx.arc(12, 6.5, 1.7, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#80608f';
  ctx.fillRect(7.5, 9, 1, 4.5);
  ctx.fillRect(10.5, 9, 1, 4.5);

  return ctx.getImageData(0, 0, 40, 40);
}

// 지도 로딩·이동 시 주변 술집을 자동 조회한다.
function initializeRunTripBarAutoLoad(mapInstance) {
  if (
    !mapInstance ||
    runTripBarAutoLoadStates.has(mapInstance)
  ) {
    return;
  }

  const state = {
    timer: null,
    controller: null,
    removed: false,
    lastAttemptAt: 0,
    cache: new Map(),
  };

  runTripBarAutoLoadStates.set(mapInstance, state);

  const cancel = () => {
    clearTimeout(state.timer);
    state.controller?.abort();
    state.controller = null;
  };

  const load = async () => {
    const container = mapInstance.getContainer();

    if (
      state.removed ||
      mapInstance.isMoving() ||
      mapInstance.getZoom() < 15 ||
      !mapInstance.isStyleLoaded() ||
      !container.getClientRects().length ||
      !container.clientWidth ||
      !container.clientHeight
    ) {
      return;
    }

    const center = mapInstance.getCenter().wrap();
    const bounds = mapInstance.getBounds();

    if (!bounds) return;

    const corners = [
      bounds.getNorthEast(),
      bounds.getNorthWest(),
      bounds.getSouthEast(),
      bounds.getSouthWest(),
    ];

    const distance = Math.max(
      ...corners.map(point => center.distanceTo(point))
    );

    if (!Number.isFinite(distance)) return;

    const radius = Math.min(
      1000,
      Math.max(100, Math.ceil(distance / 50) * 50 + 50)
    );

    const url = new URL(
      getReverseGeocodeUrl(
        Number(center.lat.toFixed(4)),
        Number(center.lng.toFixed(4))
      ),
      window.location.href
    );

    url.searchParams.set('mode', 'bars');
    url.searchParams.set('radius', String(radius));

    const key = url.toString();
    const cachedAt = state.cache.get(key);

    if (
      cachedAt !== undefined &&
      Date.now() - cachedAt < 120000
    ) {
      return;
    }

    const controller = new AbortController();
    state.controller = controller;
    state.lastAttemptAt = Date.now();

    const timeoutId = setTimeout(
      () => controller.abort(),
      8000
    );

    try {
      const response = await fetch(url, {
        signal: controller.signal,
      });

      const data = await response.json();

      if (state.removed || controller.signal.aborted) {
        return;
      }

      if (
        !response.ok ||
        data.mode !== 'bars' ||
        !['ok', 'empty'].includes(data.status) ||
        !Array.isArray(data.places)
      ) {
        throw new Error(
          `Bar lookup failed (${response.status})`
        );
      }

      state.cache.delete(key);
      state.cache.set(key, Date.now());

      while (state.cache.size > 24) {
        state.cache.delete(
          state.cache.keys().next().value
        );
      }

      collectRunTripBarPlaces(data.places);
      syncRunTripBarIcons(freeRunTripMapboxMainMap);
      syncRunTripBarIcons(freeRunTripMapboxSearchMap);
    } catch (error) {
      if (!controller.signal.aborted && !state.removed) {
        console.warn(
          '술집 자동 조회를 완료하지 못했어요.',
          error
        );
      }
    } finally {
      clearTimeout(timeoutId);

      if (state.controller === controller) {
        state.controller = null;
      }
    }
  };

  const schedule = () => {
    if (state.removed) return;

    clearTimeout(state.timer);

    const delay = Math.max(
      650,
      state.lastAttemptAt + 5000 - Date.now()
    );

    state.timer = setTimeout(load, delay);
  };

  mapInstance.on('movestart', cancel);
  mapInstance.on('moveend', schedule);
  mapInstance.on('resize', schedule);
  mapInstance.on('style.load', schedule);
  mapInstance.once('idle', schedule);

  mapInstance.once('remove', () => {
    state.removed = true;
    cancel();

    mapInstance.off('movestart', cancel);
    mapInstance.off('moveend', schedule);
    mapInstance.off('resize', schedule);
    mapInstance.off('style.load', schedule);
    mapInstance.off('idle', schedule);

    runTripBarAutoLoadStates.delete(mapInstance);
  });

  schedule();
}

// 술집 아이콘과 상호명을 지도에 표시한다.
function syncRunTripBarIcons(mapInstance) {
  if (!mapInstance) return;

  initializeRunTripBarAutoLoad(mapInstance);

  let state = runTripBarMapStates.get(mapInstance);

  if (!state) {
    state = {
      signature: '',
      warned: false,
    };

    runTripBarMapStates.set(mapInstance, state);

    const refresh = () => {
      syncRunTripBarIcons(mapInstance);
    };

    const reset = () => {
      state.signature = '';
      state.warned = false;
      syncRunTripBarIcons(mapInstance);
    };

    mapInstance.on('idle', refresh);
    mapInstance.on('style.load', reset);

    mapInstance.once('remove', () => {
      mapInstance.off('idle', refresh);
      mapInstance.off('style.load', reset);
      runTripBarMapStates.delete(mapInstance);
    });
  }

  if (!mapInstance.isStyleLoaded()) return;

  if (
    !runTripBarPlaces.size &&
    !mapInstance.getSource(RUNTRIP_BAR_SOURCE)
  ) {
    return;
  }

  try {
    if (!mapInstance.hasImage(RUNTRIP_BAR_IMAGE)) {
      mapInstance.addImage(
        RUNTRIP_BAR_IMAGE,
        createRunTripBarImage(),
        { pixelRatio: 2 }
      );
    }

    const basePois = getRunTripVisibleBasePois(mapInstance);

    const features = [...runTripBarPlaces.values()]
      .filter(place => !hasRunTripBarBasePoi(place, basePois))
      .map(place => ({
        type: 'Feature',
        id: place.id,
        properties: {
          barId: place.id,
          name: place.name,
        },
        geometry: {
          type: 'Point',
          coordinates: [
            place.longitude,
            place.latitude,
          ],
        },
      }));

    const data = {
      type: 'FeatureCollection',
      features,
    };

    const signature = JSON.stringify(features);
    const source = mapInstance.getSource(RUNTRIP_BAR_SOURCE);

    if (!source) {
      mapInstance.addSource(RUNTRIP_BAR_SOURCE, {
        type: 'geojson',
        data,
      });
    } else if (signature !== state.signature) {
      source.setData(data);
    }

    if (!mapInstance.getLayer(RUNTRIP_BAR_LAYER)) {
      mapInstance.addLayer({
        id: RUNTRIP_BAR_LAYER,
        type: 'symbol',
        source: RUNTRIP_BAR_SOURCE,
        slot: 'top',
        minzoom: 15,
        layout: {
          'icon-image': RUNTRIP_BAR_IMAGE,
          'icon-size': 1,
          'icon-allow-overlap': true,
          'icon-ignore-placement': true,
          'text-field': ['get', 'name'],
          'text-font': [
            'Open Sans Semibold',
            'Arial Unicode MS Regular',
          ],
          'text-size': 12,
          'text-anchor': 'top',
          'text-offset': [0, 1.1],
          'text-justify': 'center',
          'text-max-width': 10,
          'text-line-height': 1.2,
          'text-padding': 3,
          'text-allow-overlap': false,
          'text-ignore-placement': false,
          'text-optional': true,
        },
        paint: {
          'icon-emissive-strength': 0.9,
          'text-color': '#80608f',
          'text-halo-color': '#ffffff',
          'text-halo-width': 1,
          'text-emissive-strength': 0.9,
        },
      });
    }

    state.signature = signature;
    state.warned = false;
  } catch (error) {
    if (!state.warned) {
      console.warn(
        '술집 아이콘 표시를 완료하지 못했어요.',
        error
      );

      state.warned = true;
    }
  }
}

// 사용자가 직접 누른 술집의 정보를 반환한다.
function getRunTripBarFromMapClick(mapInstance, event) {
  if (
    !mapInstance ||
    !event?.point ||
    !mapInstance.getLayer(RUNTRIP_BAR_LAYER) ||
    mapInstance.getZoom() < 15
  ) {
    return null;
  }

  const hits = mapInstance.queryRenderedFeatures(
    event.point,
    { layers: [RUNTRIP_BAR_LAYER] }
  );

  const candidates = hits
    .map(feature => {
      const id = feature.properties?.barId;
      return runTripBarPlaces.get(id);
    })
    .filter(Boolean);

  const distance = place => {
    const point = mapInstance.project([
      place.longitude,
      place.latitude,
    ]);

    return Math.hypot(
      point.x - event.point.x,
      point.y - event.point.y
    );
  };

  candidates.sort(
    (a, b) => distance(a) - distance(b)
  );

  const place = candidates[0];

  if (!place) return null;

  return {
    ...place,
    matchedGooglePlaceId: place.id,
    displayName: place.name,
    primaryText: place.name,
    secondaryText: place.address,
    roadAddress: '',
    lotAddress: '',
    brand: '',
    source: 'google-bar-icon',
    nameSource: 'google-places',
    addressSource: 'google-places',
    isMapPoi: true,
    nearbyPlaces: [],
    nearbyStatus: 'selected',
    mapDetailsState: 'ready',
  };
}
function initializeRunTripCafeAutoLoad(mapInstance) {
  if (!mapInstance || runTripCafeAutoLoadStates.has(mapInstance)) return;

  const state = {
    timer: null,
    controller: null,
    removed: false,
    lastAttemptAt: 0,
    cache: new Map()
  };
  runTripCafeAutoLoadStates.set(mapInstance, state);

  const cancel = () => {
    clearTimeout(state.timer);
    state.controller?.abort();
    state.controller = null;
  };

  const load = async () => {
    const container = mapInstance.getContainer();
    if (
      state.removed ||
      mapInstance.isMoving() ||
      mapInstance.getZoom() < 15 ||
      !mapInstance.isStyleLoaded() ||
      !container.getClientRects().length ||
      !container.clientWidth || !container.clientHeight
    ) return;

    const center = mapInstance.getCenter().wrap();
    const bounds = mapInstance.getBounds();
    if (!bounds) return;

    const corners = [
      bounds.getNorthEast(), bounds.getNorthWest(),
      bounds.getSouthEast(), bounds.getSouthWest()
    ];
    const distance = Math.max(
      ...corners.map((point) => center.distanceTo(point))
    );
    if (!Number.isFinite(distance)) return;

    const radius = Math.min(
      1000,
      Math.max(100, Math.ceil(distance / 50) * 50 + 50)
    );

    const url = new URL(
      getReverseGeocodeUrl(
        Number(center.lat.toFixed(4)),
        Number(center.lng.toFixed(4))
      ),
      window.location.href
    );
    url.searchParams.set('mode', 'cafes');
    url.searchParams.set('radius', String(radius));

    const key = url.toString();
    const cachedAt = state.cache.get(key);

    if (
      cachedAt !== undefined &&
      Date.now() - cachedAt < 120000
    ) return;

    const controller = new AbortController();
    state.controller = controller;
    state.lastAttemptAt = Date.now();

    const timeoutId = setTimeout(
      () => controller.abort(),
      8000
    );

    try {
      const response = await fetch(url, {
        signal: controller.signal
      });
      const data = await response.json();

      if (state.removed || controller.signal.aborted) return;

      if (
        !response.ok ||
        data.mode !== 'cafes' ||
        !['ok', 'empty'].includes(data.status) ||
        !Array.isArray(data.places)
      ) {
        throw new Error(
          `Cafe lookup failed (${response.status})`
        );
      }

      state.cache.delete(key);
      state.cache.set(key, Date.now());

      while (state.cache.size > 24) {
        state.cache.delete(state.cache.keys().next().value);
      }

      collectRunTripCafeIconPlaces(data.places);
      syncRunTripCafeIcons(freeRunTripMapboxMainMap);
      syncRunTripCafeIcons(freeRunTripMapboxSearchMap);
    } catch (error) {
      if (!controller.signal.aborted && !state.removed) {
        console.warn(
          '카페 자동 조회를 완료하지 못했어요.',
          error
        );
      }
    } finally {
      clearTimeout(timeoutId);

      if (state.controller === controller) {
        state.controller = null;
      }
    }
  };

  const schedule = () => {
    if (state.removed) return;

    clearTimeout(state.timer);

    const delay = Math.max(
      650,
      state.lastAttemptAt + 5000 - Date.now()
    );
    state.timer = setTimeout(load, delay);
  };

  mapInstance.on('movestart', cancel);
  mapInstance.on('moveend', schedule);
  mapInstance.on('resize', schedule);
  mapInstance.on('style.load', schedule);
  mapInstance.once('idle', schedule);

  mapInstance.once('remove', () => {
    state.removed = true;
    cancel();

    mapInstance.off('movestart', cancel);
    mapInstance.off('moveend', schedule);
    mapInstance.off('resize', schedule);
    mapInstance.off('style.load', schedule);
    mapInstance.off('idle', schedule);

    runTripCafeAutoLoadStates.delete(mapInstance);
  });

  schedule();
}

function getRunTripCafeIconSprite() {
  const paths = new Set();

  for (const entry of performance.getEntriesByType('resource')) {
    try {
      const url = new URL(entry.name);

      if (
        url.hostname === 'api.mapbox.com' &&
        url.pathname.includes('/styles/v1/mapbox/standard/') &&
        url.pathname.endsWith('/iconset.pbf')
      ) {
        paths.add(url.pathname);
      }
    } catch {
      continue;
    }
  }

  // 원본이 여러 개라면 임의로 선택하지 않는다.
  if (paths.size !== 1) return '';

  return [...paths][0]
    .replace('/styles/v1/', 'mapbox://sprites/')
    .replace(/\/iconset\.pbf$/, '');
}

function syncRunTripCafeIcons(mapInstance) {
  if (!mapInstance) return;

  syncRunTripConvenienceIcons(mapInstance);
  syncRunTripBarIcons(mapInstance);

  initializeRunTripCafeAutoLoad(mapInstance);

  let state = runTripCafeIconMapStates.get(mapInstance);

  if (!state) {
    state = { signature: '', warned: false };
    runTripCafeIconMapStates.set(mapInstance, state);

    const refresh = () => syncRunTripCafeIcons(mapInstance);

    const reset = () => {
      state.signature = '';
      state.warned = false;
    };

    // 로딩 중 받은 데이터는 지도가 준비되면 반영한다.
    mapInstance.on('idle', refresh);
    mapInstance.on('style.load', reset);

    mapInstance.once('remove', () => {
      mapInstance.off('idle', refresh);
      mapInstance.off('style.load', reset);
      runTripCafeIconMapStates.delete(mapInstance);
    });
  }

  if (!mapInstance.isStyleLoaded()) return;

  const importId = 'freeruntrip-cafe-icons';
  const imports = mapInstance.getStyle()?.imports || [];
  const exists = imports.some((item) => item.id === importId);
  const cafes = Array.from(runTripCafeIconPlaces.values());

  if (!cafes.length && !exists) return;

  const sprite = getRunTripCafeIconSprite();

  if (!sprite) {
    if (!state.warned) {
      console.warn('카페 아이콘 원본을 하나로 확인하지 못했어요.');
      state.warned = true;
    }
    return;
  }

  const features = cafes.map((cafe) => ({
    type: 'Feature',
    properties: {
      cafeId: cafe.id,
      name: cafe.name
    },
    geometry: {
      type: 'Point',
      coordinates: [cafe.longitude, cafe.latitude]
    }
  }));

  const signature = JSON.stringify([sprite, features]);

  // 같은 데이터로 아이콘을 반복 생성하지 않는다.
  if (exists && state.signature === signature) return;

    const cafeStyle = {
    version: 8,
    sprite,
    glyphs: 'mapbox://fonts/mapbox/{fontstack}/{range}.pbf',
    sources: {
      cafes: {
        type: 'geojson',
        data: {
          type: 'FeatureCollection',
          features
        }
      }
    },
    layers: [{
      id: 'cafe-icons',
      type: 'symbol',
      source: 'cafes',
      minzoom: 15,
      layout: {
        'icon-image': ['image', 'cafe', {
          params: {
            background: '#536f80',
            icon: '#ffffff',
            'background-stroke': '#ffffff',
            'icon-stroke': 'rgba(0,0,0,0)'
          }
        }],
        'icon-size': 1,
        'icon-allow-overlap': true,
                'icon-ignore-placement': true,
        'text-field': ['get', 'name'],
        'text-font': [
          'Open Sans Semibold',
          'Arial Unicode MS Regular'
        ],
        'text-size': 12,
        'text-anchor': 'top',
        'text-offset': [0, 1.1],
        'text-justify': 'center',
        'text-max-width': 10,
        'text-line-height': 1.2,
        'text-padding': 3,
        'text-allow-overlap': false,
        'text-ignore-placement': false,
        'text-optional': true
      },
      paint: {
        'icon-emissive-strength': 0.9,
        'text-color': '#536f80',
        'text-halo-color': '#ffffff',
        'text-halo-width': 1,
        'text-emissive-strength': 0.9
      }
    }]
  };

  try {
    if (exists) {
            // 기존 import 정보를 유지하고 카페 데이터를 갱신한다.
      const currentImport = imports.find(
        (item) => item.id === importId
      );

      mapInstance.updateImport(importId, {
        ...currentImport,
        id: importId,
        data: cafeStyle
      });
    } else {
      mapInstance.addImport({
        id: importId,
        url: 'data:application/json,' +
          encodeURIComponent(JSON.stringify(cafeStyle)),
        data: cafeStyle
      });
    }

    state.signature = signature;
    state.warned = false;
  } catch (error) {
    if (!state.warned) {
      console.warn(
        '카페 아이콘 자동 표시를 완료하지 못했어요.',
        error
      );
      state.warned = true;
    }
  }
}
function collectRunTripCafeIconPlaces(candidates) {
  if (!Array.isArray(candidates)) return;

  for (const candidate of candidates) {
    const types = Array.isArray(candidate?.types)
      ? candidate.types
      : [];

    if (
      !types.includes('cafe') &&
      !types.includes('coffee_shop')
    ) {
      continue;
    }

    const id = typeof candidate.id === 'string'
      ? candidate.id.trim()
      : '';

    const name = cleanRunTripMapPlaceText(
      candidate.displayName?.text
    );
    const address = cleanRunTripMapPlaceText(
      candidate.formattedAddress
    );
    const latitude = candidate.location?.latitude;
    const longitude = candidate.location?.longitude;

    if (
      !id || !name || !address ||
      name.normalize('NFC') === address.normalize('NFC') ||
      !Number.isFinite(latitude) ||
      !Number.isFinite(longitude) ||
      Math.abs(latitude) > 90 ||
      Math.abs(longitude) > 180
    ) {
      continue;
    }

    // 같은 주소의 다른 카페는 유지하고, 같은 장소 ID만 갱신한다.
    runTripCafeIconPlaces.set(id, {
      id,
      googlePlaceId: id,
      name,
      address,
      latitude,
      longitude,
      category: cleanRunTripMapPlaceText(
        candidate.primaryTypeDisplayName?.text
      ) || 'cafe',
      types: [...types]
    });
  }
}
async function loadRunTripMapPlaceDetails(place) {
  const requestId =
    ++runTripMapPlaceDetailRequestId;

  // 편의점 아이콘은 조회된 매장 정보를 그대로 사용한다.
  // 주변 건물이나 다른 매장 정보로 덮어쓰지 않는다.
  if (
  [
    'google-convenience-icon',
    'google-bar-icon',
  ].includes(place?.source) &&
  place.mapDetailsState === 'ready'
) {
  showRunTripMapPlaceSheet(place);
  return;
}

  const latitude = Number(place?.latitude);
  const longitude = Number(place?.longitude);

  if (
    place?.latitude == null ||
    place?.longitude == null ||
    !Number.isFinite(latitude) ||
    !Number.isFinite(longitude) ||
    latitude < -90 ||
    latitude > 90 ||
    longitude < -180 ||
    longitude > 180
  ) {
    hideRunTripMapPlaceSheet();
    return;
  }

  const pendingPlace = {
    ...place,
    mapDetailsState: 'loading'
  };

  showRunTripMapPlaceSheet(pendingPlace);

  runTripMapPlaceAddress.textContent =
    '주소를 확인하고 있어요…';

  updateRunTripMapPlaceActionState();

  const controller = new AbortController();

    const timeoutId = setTimeout(function () {
    controller.abort();
  }, 20000);

  try {
        let detailsUrl = getReverseGeocodeUrl(
      latitude,
      longitude
    );

        detailsUrl += '&includeNearby=1';
    const mapName =
      cleanRunTripMapPlaceText(place.name);

    if (
      place.source === 'mapbox-map-feature' &&
      place.isMapPoi &&
      mapName &&
      mapName !== '선택한 장소'
    ) {
      detailsUrl +=
        `&poiName=${encodeURIComponent(mapName)}`;
    }

    const response = await fetch(
      detailsUrl,
      { signal: controller.signal }
    );

    const data = await response.json();

    // 다른 지점을 선택했거나 정보창을 닫았다면 무시한다.
    if (
      requestId !== runTripMapPlaceDetailRequestId ||
      selectedRunTripMapPlace !== pendingPlace
    ) {
      return;
    }

    const googlePlace = data?.place;

    const googleAddress =
      cleanRunTripMapPlaceText(
        googlePlace?.address ||
        googlePlace?.roadAddress ||
        googlePlace?.lotAddress
      );

    if (
      !response.ok ||
      !googlePlace ||
      !googleAddress
    ) {
      throw new Error(
        'Google 주소 조회 결과가 없습니다.'
      );
    }

    const placeholderNames = new Set([
      '선택한 위치',
      '선택한 장소'
    ]);

    // 아이콘 없는 좌표 선택은 이름을 추측하지 않는다.
    const isCoordinatePlace =
      place.source === 'map-coordinate';

    const originalName =
      cleanRunTripMapPlaceText(place.name);

    const placeName =
      !isCoordinatePlace &&
      !placeholderNames.has(originalName)
        ? originalName
        : '';

    const brandName =
      !isCoordinatePlace
        ? cleanRunTripMapPlaceText(
            Array.isArray(place.brand)
              ? place.brand.join(', ')
              : place.brand
          )
        : '';

        const matchedPoi =
      !isCoordinatePlace && place.isMapPoi
        ? data?.matchedPoi
        : null;

    const matchedName =
      cleanRunTripMapPlaceText(matchedPoi?.name);

    const displayName =
      matchedName ||
      placeName ||
      brandName ||
      googleAddress;

    const detailedPlace = {
      ...place,

      name: displayName,
      displayName,
      primaryText: displayName,

      address: googleAddress,
      roadAddress: googleAddress,
      lotAddress: '',
      secondaryText: googleAddress,

      // 역지오코딩 결과의 좌표로 이동시키지 않는다.
      latitude,
      longitude,

      googlePlaceId:
        googlePlace.googlePlaceId ||
        googlePlace.id ||
        '',

            matchedGooglePlaceId:
        matchedPoi?.googlePlaceId || '',

      nameSource:
        matchedName
          ? 'google-places'
          : place.source,

      category:
        cleanRunTripMapPlaceText(
          matchedPoi?.category
        ) || place.category,

      brand: brandName,

            addressSource: 'google-geocoding',
      language: data.language || '',

      nearbyPlaces: Array.isArray(data.nearbyPlaces)
        ? data.nearbyPlaces.filter((candidate) => {
            const location = candidate?.location;

            return (
              candidate?.id &&
              cleanRunTripMapPlaceText(
                candidate?.displayName?.text
              ) &&
              Number.isFinite(location?.latitude) &&
              Number.isFinite(location?.longitude) &&
              Math.abs(location.latitude) <= 90 &&
              Math.abs(location.longitude) <= 180
            );
          })
        : [],

      nearbyStatus:
        typeof data.nearbyStatus === 'string'
          ? data.nearbyStatus
          : 'not_requested',

      mapDetailsState: 'ready'
    };
      collectRunTripCafeIconPlaces(data.nearbyPlaces);

      syncRunTripCafeIcons(freeRunTripMapboxMainMap);
      syncRunTripCafeIcons(freeRunTripMapboxSearchMap);
            // 선택한 장소의 이름을 유지한다.
      const displayedPlace = { ...detailedPlace };
      delete displayedPlace.runTripCafeRepresentative;

    showRunTripMapPlaceSheet(displayedPlace);

    updateRunTripMapPlaceActionState();

    console.log(
      'FreeRunTrip MAP PLACE DETAILS',
      selectedRunTripMapPlace
    );
  } catch (error) {
    if (
      requestId !== runTripMapPlaceDetailRequestId ||
      selectedRunTripMapPlace !== pendingPlace
    ) {
      return;
    }

    pendingPlace.mapDetailsState = 'error';
    resetRunTripPlaceMore(pendingPlace);

    runTripMapPlaceAddress.textContent =
      '주소를 찾지 못했어요. 같은 지점을 다시 터치해 주세요.';

    updateRunTripMapPlaceActionState();

    console.warn(
      'FreeRunTrip 지도 주소 조회 실패:',
      error
    );
  } finally {
    clearTimeout(timeoutId);
  }
}
closeRunTripMapPlaceSheetBtn.addEventListener(
  'click',
  function () {
    hideRunTripMapPlaceSheet();
  }
);

setRunTripMapPlaceAsOriginBtn.addEventListener(
  'click',
  function () {
    const place = selectedRunTripMapPlace;

    if (!getRunTripPlaceLatLng(place)) {
      return;
    }

    const displayName =
      getRunTripPlaceDisplayName(place);

    selectedRunTripOrigin = place;
    runTripOriginInput.value = displayName;

    if (runTripReturnToggle.checked) {
      syncRunTripReturnDestination();
    }

    finishRunTripMapPlaceSelection(
      `${displayName}을(를) 출발지로 선택했어요.`
    );
  }
);

addRunTripMapPlaceAsWaypointBtn.addEventListener(
  'click',
  function () {
    const place = selectedRunTripMapPlace;

    if (!getRunTripPlaceLatLng(place)) {
      return;
    }

    let targetInput =
      findRunTripEmptyWaypointInput();

    if (!targetInput) {
      if (
        runTripWaypointCount >=
        MAX_RUNTRIP_WAYPOINTS
      ) {
        return;
      }

      addRunTripWaypoint(place, false);

      const inputs =
        runTripWaypoints.querySelectorAll(
          '.runtrip-waypoint-input'
        );

      targetInput = inputs[inputs.length - 1];
    } else {
      targetInput.runTripPlace = place;
      targetInput.value =
        getRunTripPlaceDisplayName(place);
    }

    refreshRunTripWaypointLabels();
    updateRunTripMapPlaceActionState();

    const waypointInputs = Array.from(
      runTripWaypoints.querySelectorAll(
        '.runtrip-waypoint-input'
      )
    );

    const waypointNumber =
      waypointInputs.indexOf(targetInput) + 1;

    const displayName =
      getRunTripPlaceDisplayName(place);

    finishRunTripMapPlaceSelection(
      `${displayName}을(를) 경유지 ${waypointNumber}(으)로 선택했어요.`
    );
  }
);

setRunTripMapPlaceAsDestinationBtn.addEventListener(
  'click',
  function () {
    const place = selectedRunTripMapPlace;

    if (!getRunTripPlaceLatLng(place)) {
      return;
    }

    const displayName =
      getRunTripPlaceDisplayName(place);

    selectedRunTripDestination = place;
    isRunTripDestinationAutoSetFromOrigin = false;

    if (runTripReturnToggle.checked) {
      runTripReturnToggle.checked = false;
    }

    runTripDestinationInput.value =
      displayName;

    finishRunTripMapPlaceSelection(
      `${displayName}을(를) 도착지로 선택했어요.`
    );
  }
);
let freeRunTripMapboxSearchMap = null;
let activeRunTripSearchTarget = null;
let runTripSearchTimer = null;
let runTripSearchRequestId = 0;
let pendingRunTripPreviewFocusLatLng = null;
let selectedRunTripOrigin = null;
let selectedRunTripDestination = null;
let isRunTripDestinationAutoSetFromOrigin = false;

let isGettingRunTripCurrentLocation = false;

let mapboxRunTripPlannedRouteSourceReady = false;
let mapboxRunTripPreviewMarkers = [];

// RunTrip 검색 지도 전용 위치마커
let mapboxRunTripSearchPreviewMarkers = [];
const RUNTRIP_SEARCH_ROUTE_SOURCE_ID =
  'freeruntrip-search-route-source';

const RUNTRIP_SEARCH_ROUTE_LAYER_ID =
  'freeruntrip-search-route-layer';

let runTripSearchRouteRequestId = 0;

let mapboxRunTripActualRouteSourceReady = false;

let runTripPlannedRouteProgressMetrics = null;
let runTripPlannedRouteProgressLegIndex = -1;
let runTripPlannedRouteProgressLegReference = null;
let runTripPlannedRouteProgressProjection = null;
let runTripPlannedRouteTransitionStartLatLng = null;
let runTripPlannedRouteProgressActualDistanceMeters = 0;

const RUNTRIP_PLANNED_ROUTE_INITIAL_SEARCH_METERS = 180;
const RUNTRIP_PLANNED_ROUTE_MIN_FORWARD_SEARCH_METERS = 50;
const RUNTRIP_PLANNED_ROUTE_FORWARD_DISTANCE_MULTIPLIER = 3;
const RUNTRIP_PLANNED_ROUTE_FORWARD_BUFFER_METERS = 20;
const RUNTRIP_PLANNED_ROUTE_BACKTRACK_SEGMENTS = 2;
const MAPBOX_RUNTRIP_ACTUAL_ROUTE_SOURCE_ID =
  'freeruntrip-runtrip-actual-route-source';

const MAPBOX_RUNTRIP_ACTUAL_ROUTE_LAYER_ID =
  'freeruntrip-runtrip-actual-route-layer';

const MAPBOX_RUNTRIP_PLANNED_ROUTE_SOURCE_ID =
  'freeruntrip-runtrip-planned-route-source';

const MAPBOX_RUNTRIP_PLANNED_ROUTE_LAYER_ID =
  'freeruntrip-runtrip-planned-route-layer';

const MAPBOX_RUNTRIP_NAVIGATION_CASING_LAYER_ID =
  'freeruntrip-runtrip-navigation-casing-layer';

const MAPBOX_RUNTRIP_NAVIGATION_ROUTE_LAYER_ID =
  'freeruntrip-runtrip-navigation-route-layer';

const MAPBOX_RUNTRIP_NAVIGATION_ARROW_LAYER_ID =
  'freeruntrip-runtrip-navigation-arrow-layer';

/*
  보행 경로의 계산 좌표는 그대로 유지하고,
  화면에 보이는 예정 경로만 진행 방향 오른쪽의 도로 측면에 표시한다.
  확대할수록 도로 폭도 넓어지므로 offset을 함께 키운다.
*/
function createMapboxRunTripRouteOffsetDirectionExpression() {
  return [
    'case',
    ['has', 'routeOffsetDirection'],
    ['get', 'routeOffsetDirection'],
    1
  ];
}

function createMapboxRunTripRouteLineOffset() {
  // 표시 좌표를 직접 이동하므로 이중으로 이동하지 않는다.
  return 0;
}

function createMapboxRunTripRouteArrowOffset() {
  // 화살표도 이동된 경로 좌표를 공유한다.
  return [0, 0];
}

// 확대·축소 때 오프셋이 누적되지 않도록 원본 표시 데이터를 보관한다.
let mapboxRunTripRouteDisplayBaseData = null;

function getMapboxRunTripRouteDisplayOffsetPixels(zoom) {
  const stops = [[14, 2], [16, 4], [18, 7], [20, 10]];

  if (zoom <= 14) return 2;

  for (let index = 1; index < stops.length; index++) {
    const [endZoom, endOffset] = stops[index];
    const [startZoom, startOffset] = stops[index - 1];

    if (zoom <= endZoom) {
      return startOffset + (endOffset - startOffset) *
        (zoom - startZoom) / (endZoom - startZoom);
    }
  }

  return 10;
}

// 표시용 좌표만 이동한다. 거리·도착 판정용 원본 좌표는 변경하지 않는다.
function offsetMapboxRunTripDisplayCoordinates(coordinates, offset, zoom) {
  const worldSize = 512 * Math.pow(2, zoom);
  const points = [];
  let previousLongitude = null;

  for (const coordinate of coordinates) {
    let longitude = Number(coordinate[0]);
    const latitude = Math.max(
      -85.05112878,
      Math.min(85.05112878, Number(coordinate[1]))
    );

    if (!Number.isFinite(longitude) || !Number.isFinite(latitude)) {
      continue;
    }

    if (previousLongitude !== null) {
      longitude -= 360 * Math.round(
        (longitude - previousLongitude) / 360
      );
    }

    previousLongitude = longitude;

    const sine = Math.sin(latitude * Math.PI / 180);
    const point = [
      (longitude + 180) / 360 * worldSize,
      (0.5 - Math.log((1 + sine) / (1 - sine)) /
        (4 * Math.PI)) * worldSize
    ];

    const previous = points[points.length - 1];

    if (
      !previous ||
      Math.hypot(
        point[0] - previous[0],
        point[1] - previous[1]
      ) > 0.01
    ) {
      points.push(point);
    }
  }

  if (points.length < 2) return [];

  const segments = points.slice(1).map(function (point, index) {
    const dx = point[0] - points[index][0];
    const dy = point[1] - points[index][1];
    const length = Math.hypot(dx, dy);

    return {
      x: dx / length,
      y: dy / length,
      length
    };
  });

  const shifted = [];

  function sidePoint(point, segment) {
    return [
      point[0] - segment.y * offset,
      point[1] + segment.x * offset
    ];
  }

  shifted.push(sidePoint(points[0], segments[0]));

  for (let index = 1; index < points.length - 1; index++) {
    const previous = segments[index - 1];
    const next = segments[index];
    const point = points[index];
    const first = sidePoint(point, previous);
    const second = sidePoint(point, next);
    const dot = previous.x * next.x + previous.y * next.y;
    const denominator = 1 + dot;
    let intersection = null;

        if (denominator > 0.02) {
      const dx = -(previous.y + next.y) * offset / denominator;
      const dy = (previous.x + next.x) * offset / denominator;

      // 모서리 교점의 돌출 길이를 제한한다.
      if (Math.hypot(dx, dy) <= Math.abs(offset) * 2) {
        intersection = [
          point[0] + dx,
          point[1] + dy
        ];
      }
    }

    if (intersection) {
      shifted.push(intersection);
    } else {
      // 급회전·유턴에서 교점이 길게 튀어나오는 것을 제한한다.
      shifted.push(first, second);
    }
  }

  shifted.push(
    sidePoint(
      points[points.length - 1],
      segments[segments.length - 1]
    )
  );

  return shifted.map(function (point) {
    return [
      point[0] / worldSize * 360 - 180,
      Math.atan(
        Math.sinh(Math.PI * (1 - 2 * point[1] / worldSize))
      ) * 180 / Math.PI
    ];
  });
}

function createMapboxRunTripRoundedDisplayData(data, zoom) {
  const offset =
    getMapboxRunTripRouteDisplayOffsetPixels(
      zoom
    );

  const sourceFeatures =
    Array.isArray(data?.features)
      ? data.features
      : [];

  const shiftedFeatures =
    sourceFeatures
      .map(function (feature) {
        const rawDirection =
  Number(
    feature?.properties
      ?.routeOffsetDirection
  );

const direction =
  Number.isFinite(rawDirection)
    ? Math.max(
        -1,
        Math.min(1, rawDirection)
      )
    : 1;

        return {
          ...feature,

          geometry: {
            type: 'LineString',

            coordinates:
              offsetMapboxRunTripDisplayCoordinates(
                feature.geometry.coordinates,
                offset * direction,
                zoom
              )
          }
        };
      })
      .filter(function (feature) {
        return (
          Array.isArray(
            feature?.geometry?.coordinates
          ) &&
          feature.geometry.coordinates
            .length >= 2
        );
      });

  const connectedFeatures = [];

  shiftedFeatures.forEach(
    function (feature, index) {
      if (index > 0) {
        const previousFeature =
          shiftedFeatures[index - 1];

        const previousCoordinates =
          previousFeature
            ?.geometry
            ?.coordinates;

        const currentCoordinates =
          feature
            ?.geometry
            ?.coordinates;

        const previousEnd =
          Array.isArray(previousCoordinates)
            ? previousCoordinates[
                previousCoordinates.length - 1
              ]
            : null;

        const currentStart =
          Array.isArray(currentCoordinates)
            ? currentCoordinates[0]
            : null;

        if (
          Array.isArray(previousEnd) &&
          previousEnd.length >= 2 &&
          Array.isArray(currentStart) &&
          currentStart.length >= 2
        ) {
          const longitudeGap =
            Math.abs(
              Number(previousEnd[0]) -
              Number(currentStart[0])
            );

          const latitudeGap =
            Math.abs(
              Number(previousEnd[1]) -
              Number(currentStart[1])
            );

          if (
            longitudeGap > 1e-10 ||
            latitudeGap > 1e-10
          ) {
            connectedFeatures.push({
              type: 'Feature',

              properties: {
                routeDisplayBridge: true
              },

              geometry: {
                type: 'LineString',

                coordinates: [
                  [
                    Number(previousEnd[0]),
                    Number(previousEnd[1])
                  ],

                  [
                    Number(currentStart[0]),
                    Number(currentStart[1])
                  ]
                ]
              }
            });
          }
        }
      }

      connectedFeatures.push(feature);
    }
  );

  return {
    type: 'FeatureCollection',
    features: connectedFeatures
  };
}

function refreshMapboxRunTripRoundedDisplay() {
  if (
    !freeRunTripMapboxMainMap ||
    !mapboxRunTripRouteDisplayBaseData
  ) {
    return;
  }

  const source = freeRunTripMapboxMainMap.getSource(
    MAPBOX_RUNTRIP_PLANNED_ROUTE_SOURCE_ID
  );

  if (!source) return;

  const zoom = Number(freeRunTripMapboxMainMap.getZoom());

  if (!Number.isFinite(zoom)) return;

  source.setData(
    createMapboxRunTripRoundedDisplayData(
      mapboxRunTripRouteDisplayBaseData,
      zoom
    )
  );
}
function getMapboxRunTripStepCurveStats(
  step
) {
  const points =
    Array.isArray(step?.geometry)
      ? step.geometry.filter(function (point) {
          return (
            Array.isArray(point) &&
            point.length >= 2 &&
            Number.isFinite(Number(point[0])) &&
            Number.isFinite(Number(point[1]))
          );
        })
      : [];

  let signedTurnRadians = 0;
  let maximumTurnDegrees = 0;
  let curvedVertices = 0;

  for (
    let index = 1;
    index < points.length - 1;
    index++
  ) {
    const previous = points[index - 1];
    const current = points[index];
    const next = points[index + 1];

    const longitudeScale =
      Math.max(
        0.1,
        Math.cos(
          Number(current[0]) *
            Math.PI / 180
        )
      );

    const incomingX =
      (Number(current[1]) -
        Number(previous[1])) *
      longitudeScale;

    const incomingY =
      Number(current[0]) -
      Number(previous[0]);

    const outgoingX =
      (Number(next[1]) -
        Number(current[1])) *
      longitudeScale;

    const outgoingY =
      Number(next[0]) -
      Number(current[0]);

    const turnRadians =
      Math.atan2(
        incomingX * outgoingY -
          incomingY * outgoingX,
        incomingX * outgoingX +
          incomingY * outgoingY
      );

    const turnDegrees =
      turnRadians * 180 / Math.PI;

    signedTurnRadians += turnRadians;

    maximumTurnDegrees =
      Math.max(
        maximumTurnDegrees,
        Math.abs(turnDegrees)
      );

    if (Math.abs(turnDegrees) >= 5) {
      curvedVertices++;
    }
  }

  return {
    geometryPoints: points.length,
    totalTurnDegrees:
      signedTurnRadians * 180 / Math.PI,
    maximumTurnDegrees,
    curvedVertices
  };
}
/*
  회전교차로 step의 곡선 방향을 계산한다.

  왼쪽으로 휘는 경로는 오른쪽이 외측이므로 1,
  오른쪽으로 휘는 경로는 왼쪽이 외측이므로 -1을 반환한다.
*/
function getMapboxRunTripRoundaboutOutsideDirection(
  step
) {
  const curveStats =
    getMapboxRunTripStepCurveStats(step);

  if (curveStats.totalTurnDegrees > 3) {
    return 1;
  }

  if (curveStats.totalTurnDegrees < -3) {
    return -1;
  }

  const bearingBefore =
    Number(step?.maneuver?.bearingBefore);

  const bearingAfter =
    Number(step?.maneuver?.bearingAfter);

  if (
    Number.isFinite(bearingBefore) &&
    Number.isFinite(bearingAfter)
  ) {
    const turnDegrees =
      (
        bearingAfter -
        bearingBefore +
        540
      ) % 360 - 180;

    if (Math.abs(turnDegrees) > 5) {
      return turnDegrees > 0 ? -1 : 1;
    }
  }

  const modifier = String(
    step?.maneuver?.modifier || ''
  ).toLowerCase();

  if (modifier.includes('right')) {
    return -1;
  }

  return 1;
}
/*
  전체 legSteps에서 명시적 회전교차로와
  회전교차로 형태의 원호 구간을 수집한다.
*/
function getMapboxRunTripRoundaboutSections(
  legSteps
) {
  const sourceLegSteps =
    Array.isArray(legSteps)
      ? legSteps
      : Array.isArray(
          latestRunTripRouteSummary?.legSteps
        )
        ? latestRunTripRouteSummary.legSteps
        : [];

  const sections = [];

  sourceLegSteps.forEach(function (steps) {
    if (!Array.isArray(steps)) {
      return;
    }

    steps.forEach(function (step) {
      const maneuverType = String(
        step?.maneuver?.type || ''
      ).toLowerCase();

      const geometry =
        Array.isArray(step?.geometry)
          ? step.geometry.filter(
              function (point) {
                return (
                  Array.isArray(point) &&
                  point.length >= 2 &&
                  Number.isFinite(
                    Number(point[0])
                  ) &&
                  Number.isFinite(
                    Number(point[1])
                  )
                );
              }
            )
          : [];

      const curveStats =
        getMapboxRunTripStepCurveStats(
          step
        );

      const distanceMeters =
        Math.max(
          0,
          Number(step?.distanceMeters) || 0
        );

      const isExplicitRoundabout =
        maneuverType === 'roundabout' ||
        maneuverType === 'rotary';

      const isRoundaboutLikeCurve =
        curveStats.geometryPoints >= 5 &&
        curveStats.curvedVertices >= 4 &&
        Math.abs(
          curveStats.totalTurnDegrees
        ) >= 50 &&
        curveStats.maximumTurnDegrees <= 30 &&
        distanceMeters >= 15 &&
        distanceMeters <= 120;

      if (
        !isExplicitRoundabout &&
        !isRoundaboutLikeCurve
      ) {
        return;
      }

      const metrics =
        buildRunTripNavigationRouteMetrics(
          geometry
        );

      if (!metrics) {
        return;
      }

      sections.push({
        metrics,
        routeOffsetDirection:
          getMapboxRunTripRoundaboutOutsideDirection(
            step
          )
      });
    });
  });

  return sections;
}
/*
  전체 경로 segment와 회전교차로 step segment가
  같은 방향으로 진행하는지 계산한다.

  1에 가까우면 같은 방향,
  -1에 가까우면 반대 방향이다.
*/
function getMapboxRunTripSegmentAlignment(
  first,
  second,
  section,
  projection
) {
  const sectionPoints =
    section?.metrics?.points;

  const sectionIndex =
    Number(projection?.routeSegmentIndex);

  if (
    !Array.isArray(first) ||
    !Array.isArray(second) ||
    !Array.isArray(sectionPoints) ||
    !Number.isInteger(sectionIndex) ||
    sectionIndex < 0 ||
    sectionIndex >=
      sectionPoints.length - 1
  ) {
    return -1;
  }

  const sectionFirst =
    sectionPoints[sectionIndex];

  const sectionSecond =
    sectionPoints[sectionIndex + 1];

  const referenceLatitude =
    (
      Number(first[0]) +
      Number(second[0]) +
      Number(sectionFirst[0]) +
      Number(sectionSecond[0])
    ) / 4;

  const longitudeScale =
    Math.max(
      0.1,
      Math.cos(
        referenceLatitude *
          Math.PI / 180
      )
    );

  const routeX =
    (
      Number(second[1]) -
      Number(first[1])
    ) * longitudeScale;

  const routeY =
    Number(second[0]) -
    Number(first[0]);

  const sectionX =
    (
      Number(sectionSecond[1]) -
      Number(sectionFirst[1])
    ) * longitudeScale;

  const sectionY =
    Number(sectionSecond[0]) -
    Number(sectionFirst[0]);

  const routeLength =
    Math.hypot(routeX, routeY);

  const sectionLength =
    Math.hypot(sectionX, sectionY);

  if (
    routeLength <= 0 ||
    sectionLength <= 0
  ) {
    return -1;
  }

  return (
    routeX * sectionX +
    routeY * sectionY
  ) / (
    routeLength *
    sectionLength
  );
}
/*
  일반 구간과 회전교차로 외측 구간 사이의
  오프셋 방향을 단계적으로 전환한다.

  1 → 0.5 → 0 → -0.5 → -1
*/
function smoothMapboxRunTripRouteOffsetDirections(
  directions
) {
  const normalizedDirections =
    Array.isArray(directions)
      ? directions.map(function (direction) {
          return Number(direction) < 0
            ? -1
            : 1;
        })
      : [];

  return normalizedDirections.map(
    function (direction, index) {
      const previousDirection =
        normalizedDirections[index - 1];

      const nextDirection =
        normalizedDirections[index + 1];

      if (direction < 0) {
        const touchesNormalSection =
          previousDirection > 0 ||
          nextDirection > 0;

        return touchesNormalSection
          ? -0.5
          : -1;
      }

      const touchesOutsideSection =
        previousDirection < 0 ||
        nextDirection < 0;

      if (touchesOutsideSection) {
        return 0;
      }

      const twoBeforeDirection =
        normalizedDirections[index - 2];

      const twoAfterDirection =
        normalizedDirections[index + 2];

      const approachesOutsideSection =
        twoBeforeDirection < 0 ||
        twoAfterDirection < 0;

      if (approachesOutsideSection) {
        return 0.5;
      }

      return 1;
    }
  );
}
/*
  원본 경로 좌표는 변경하지 않고 Mapbox 표시 데이터만 분리한다.

  일반 구간은 기본 오프셋 1을 사용하고,
  회전교차로 구간은 계산된 외측 방향을 사용한다.
*/
function buildMapboxRunTripRouteDisplayData(
  coordinates,
  legSteps
) {
  const routePoints =
    Array.isArray(coordinates)
      ? coordinates.filter(function (point) {
          return (
            Array.isArray(point) &&
            point.length >= 2 &&
            Number.isFinite(Number(point[0])) &&
            Number.isFinite(Number(point[1]))
          );
        }).map(function (point) {
          return [
            Number(point[0]),
            Number(point[1])
          ];
        })
      : [];

  if (routePoints.length < 2) {
    return {
      type: 'FeatureCollection',
      features: []
    };
  }

  const roundaboutSections =
    getMapboxRunTripRoundaboutSections(
      legSteps
    );

  const segmentDirections = [];

  for (
    let index = 0;
    index < routePoints.length - 1;
    index++
  ) {
    const first = routePoints[index];
    const second = routePoints[index + 1];

    const midpointLatitude =
      (first[0] + second[0]) / 2;

    const midpointLongitude =
      (first[1] + second[1]) / 2;

    let closestDistanceMeters = Infinity;
    let routeOffsetDirection = 1;

        roundaboutSections.forEach(
      function (section) {
        const projection =
          projectRunTripPointToRoute(
            midpointLatitude,
            midpointLongitude,
            {
              metrics: section.metrics
            }
          );

        const directionAlignment =
          getMapboxRunTripSegmentAlignment(
            first,
            second,
            section,
            projection
          );

        if (
          projection &&
          projection.distanceToRouteMeters <= 2 &&
          directionAlignment >= 0.5 &&
          projection.distanceToRouteMeters <
            closestDistanceMeters
        ) {
          closestDistanceMeters =
            projection.distanceToRouteMeters;

          routeOffsetDirection =
            section.routeOffsetDirection;
        }
      }
    );

    segmentDirections.push(
      routeOffsetDirection
    );
  }

    const smoothedSegmentDirections =
      smoothMapboxRunTripRouteOffsetDirections(
         segmentDirections
      );

  for (
    let index = 0;
    index < segmentDirections.length;
    index++
  ) {
    segmentDirections[index] =
      smoothedSegmentDirections[index];
  }
  const features = [];
  let currentDirection =
    segmentDirections[0] || 1;

  let currentCoordinates = [
    routePoints[0]
  ];

  function appendDisplayFeature() {
    if (currentCoordinates.length < 2) {
      return;
    }

    features.push({
      type: 'Feature',
      properties: {
        routeOffsetDirection:
          currentDirection
      },
      geometry: {
        type: 'LineString',
        coordinates:
          currentCoordinates.map(
            function (point) {
              return [
                Number(point[1]),
                Number(point[0])
              ];
            }
          )
      }
    });
  }

  for (
    let index = 0;
    index < segmentDirections.length;
    index++
  ) {
    const direction =
      segmentDirections[index];

    if (direction !== currentDirection) {
      appendDisplayFeature();

      currentDirection = direction;

      currentCoordinates = [
        routePoints[index],
        routePoints[index + 1]
      ];

      continue;
    }

    currentCoordinates.push(
      routePoints[index + 1]
    );
  }

  appendDisplayFeature();

  return {
    type: 'FeatureCollection',
    features
  };
}
function initializeMapboxRunTripPlannedRouteLayer() {
  // STEP A-22-6-8-30-17
  // 빈 지도 스타일에서 예정 경로와 화살표 생성 방지
  if (!frtMainStyleStarted) {
    return;
  }

  if (!freeRunTripMapboxMainMap) {
    return;
  }

  if (!freeRunTripMapboxMainMap.isStyleLoaded()) {
    return;
  }

  if (
    !freeRunTripMapboxMainMap.getSource(
      MAPBOX_RUNTRIP_PLANNED_ROUTE_SOURCE_ID
    )
  ) {
    freeRunTripMapboxMainMap.addSource(
      MAPBOX_RUNTRIP_PLANNED_ROUTE_SOURCE_ID,
      {
        type: 'geojson',

        data: {
          type: 'FeatureCollection',
          features: []
        }
      }
    );
  }

  if (
    !freeRunTripMapboxMainMap.getLayer(
      MAPBOX_RUNTRIP_PLANNED_ROUTE_LAYER_ID
    )
  ) {
    freeRunTripMapboxMainMap.addLayer({
      id:
        MAPBOX_RUNTRIP_PLANNED_ROUTE_LAYER_ID,

      type: 'line',

      source:
        MAPBOX_RUNTRIP_PLANNED_ROUTE_SOURCE_ID,

      layout: {
        'line-cap': 'round',
        'line-join': 'round',
        'line-round-limit': 0
      },

      paint: {
        'line-color': '#76e4d2',
        'line-width': 6,
        'line-offset':
          createMapboxRunTripRouteLineOffset(),
        'line-opacity': 0.95
        }
    });
  }

    /*
    RunTrip 실행 전 미리보기는 민트 실선으로 표시하고,
    실행 중에는 별도의 굵은 내비게이션 경로와 방향 화살표를 켠다.
    경로 설정 화면과 실제 러닝 화면 모두 민트 실선을 사용한다.
   */
  if (
    !freeRunTripMapboxMainMap.getLayer(
      MAPBOX_RUNTRIP_NAVIGATION_CASING_LAYER_ID
    )
  ) {
    freeRunTripMapboxMainMap.addLayer({
      id:
        MAPBOX_RUNTRIP_NAVIGATION_CASING_LAYER_ID,

      type: 'line',

      source:
        MAPBOX_RUNTRIP_PLANNED_ROUTE_SOURCE_ID,

      layout: {
        visibility: 'none',
        'line-cap': 'round',
        'line-join': 'round',
        'line-round-limit': 0
      },

      paint: {
        'line-color': '#0f172a',
        'line-width': [
          'interpolate',
          ['linear'],
          ['zoom'],
          16, 11,
          18, 14,
          20, 16
       ],
        'line-offset':
           createMapboxRunTripRouteLineOffset(),
        'line-opacity': 0.42
      }
    });
  }

  if (
    !freeRunTripMapboxMainMap.getLayer(
      MAPBOX_RUNTRIP_NAVIGATION_ROUTE_LAYER_ID
    )
  ) {
    freeRunTripMapboxMainMap.addLayer({
      id:
        MAPBOX_RUNTRIP_NAVIGATION_ROUTE_LAYER_ID,

      type: 'line',

      source:
        MAPBOX_RUNTRIP_PLANNED_ROUTE_SOURCE_ID,

      layout: {
        visibility: 'none',
        'line-cap': 'round',
        'line-join': 'round',
        'line-round-limit': 0
      },

      paint: {
        'line-color': '#76e4d2',
        'line-width': [
          'interpolate',
        ['linear'],
        ['zoom'],
        16, 8,
        18, 10,
        20, 12
     ],
       'line-offset':
          createMapboxRunTripRouteLineOffset(),
       'line-opacity': 0.98
      }
    });
  }

  if (
    !freeRunTripMapboxMainMap.getLayer(
      MAPBOX_RUNTRIP_NAVIGATION_ARROW_LAYER_ID
    )
  ) {
    freeRunTripMapboxMainMap.addLayer({
      id:
        MAPBOX_RUNTRIP_NAVIGATION_ARROW_LAYER_ID,

      type: 'symbol',

      source:
        MAPBOX_RUNTRIP_PLANNED_ROUTE_SOURCE_ID,

      layout: {
        visibility: 'none',
        'symbol-placement': 'line',
        'symbol-spacing': 72,
        'text-field': '➤',
        'text-size': 15,
        'text-rotation-alignment': 'map',
        'text-pitch-alignment': 'map',
        'text-offset':
          createMapboxRunTripRouteArrowOffset(),
        'text-keep-upright': false,
        'text-allow-overlap': false,
        'text-ignore-placement': true
      },

      paint: {
        'text-color': '#ffffff',
        'text-halo-color': '#43cdbb',
        'text-halo-width': 1.2,
        'text-opacity': 0.96
      }
    });
  }

  mapboxRunTripPlannedRouteSourceReady =
    true;
}

function setMapboxRunTripNavigationAppearance(
  isNavigationActive
) {
  if (
    !freeRunTripMapboxMainMap ||
    !freeRunTripMapboxMainMap.isStyleLoaded()
  ) {
    return;
  }

  initializeMapboxRunTripPlannedRouteLayer();

  const navigationVisibility =
    isNavigationActive
      ? 'visible'
      : 'none';

  const previewVisibility =
    isNavigationActive
      ? 'none'
      : 'visible';

  if (
    freeRunTripMapboxMainMap.getLayer(
      MAPBOX_RUNTRIP_PLANNED_ROUTE_LAYER_ID
    )
  ) {
    freeRunTripMapboxMainMap.setLayoutProperty(
      MAPBOX_RUNTRIP_PLANNED_ROUTE_LAYER_ID,
      'visibility',
      previewVisibility
    );
  }

  [
    MAPBOX_RUNTRIP_NAVIGATION_CASING_LAYER_ID,
    MAPBOX_RUNTRIP_NAVIGATION_ROUTE_LAYER_ID,
    MAPBOX_RUNTRIP_NAVIGATION_ARROW_LAYER_ID
  ].forEach(function (layerId) {
    if (
      freeRunTripMapboxMainMap.getLayer(
        layerId
      )
    ) {
      freeRunTripMapboxMainMap.setLayoutProperty(
        layerId,
        'visibility',
        navigationVisibility
      );
    }
  });

  /* 진행 방향 화살표가 실제 이동 경로보다 위에서 보이도록 유지한다. */
  if (
    isNavigationActive &&
    freeRunTripMapboxMainMap.getLayer(
      MAPBOX_RUNTRIP_NAVIGATION_ARROW_LAYER_ID
    )
  ) {
    freeRunTripMapboxMainMap.moveLayer(
      MAPBOX_RUNTRIP_NAVIGATION_ARROW_LAYER_ID
    );
  }
}
function initializeMapboxRunTripActualRouteLayer() {
  if (!freeRunTripMapboxMainMap) {
    return;
  }

  if (!freeRunTripMapboxMainMap.isStyleLoaded()) {
    return;
  }

  if (
    !freeRunTripMapboxMainMap.getSource(
      MAPBOX_RUNTRIP_ACTUAL_ROUTE_SOURCE_ID
    )
  ) {
    freeRunTripMapboxMainMap.addSource(
      MAPBOX_RUNTRIP_ACTUAL_ROUTE_SOURCE_ID,
      {
        type: 'geojson',
        data: {
          type: 'Feature',
          properties: {},
          geometry: {
            type: 'MultiLineString',
            coordinates: []
          }
        }
      }
    );
  }

  if (
    !freeRunTripMapboxMainMap.getLayer(
      MAPBOX_RUNTRIP_ACTUAL_ROUTE_LAYER_ID
    )
  ) {
    freeRunTripMapboxMainMap.addLayer({
      id:
        MAPBOX_RUNTRIP_ACTUAL_ROUTE_LAYER_ID,

      type: 'line',

      source:
        MAPBOX_RUNTRIP_ACTUAL_ROUTE_SOURCE_ID,

            layout: {
        visibility: 'none',
        'line-cap': 'round',
        'line-join': 'round'
      },

      paint: {
        'line-color': '#76e4d2',
        'line-width': 6,
        'line-opacity': 0.95
      }
    });
  }

  mapboxRunTripActualRouteSourceReady =
    true;

  if (
    freeRunTripMapboxMainMap.getLayer(
      MAPBOX_RUNTRIP_NAVIGATION_ARROW_LAYER_ID
    )
  ) {
    freeRunTripMapboxMainMap.moveLayer(
      MAPBOX_RUNTRIP_NAVIGATION_ARROW_LAYER_ID
    );
  }
}
function updateMapboxRunTripPlannedRoute(
  coordinates,
  legSteps = null
) {
  if (!freeRunTripMapboxMainMap) {
    return;
  }

  if (!mapboxRunTripPlannedRouteSourceReady) {
    initializeMapboxRunTripPlannedRouteLayer();
  }

  if (!mapboxRunTripPlannedRouteSourceReady) {
    return;
  }

  const source =
    freeRunTripMapboxMainMap.getSource(
      MAPBOX_RUNTRIP_PLANNED_ROUTE_SOURCE_ID
    );

  if (!source) {
    return;
  }

  const displayData =
    buildMapboxRunTripRouteDisplayData(
      coordinates,
      legSteps
    );

    mapboxRunTripRouteDisplayBaseData = displayData;
    refreshMapboxRunTripRoundedDisplay();
}

function clearMapboxRunTripPlannedRoute() {
  updateMapboxRunTripPlannedRoute([]);
}

function resetRunTripPlannedRouteProgress() {
  runTripPlannedRouteProgressMetrics = null;
  runTripPlannedRouteProgressLegIndex = -1;
  runTripPlannedRouteProgressLegReference = null;
  runTripPlannedRouteProgressProjection = null;
  runTripPlannedRouteProgressActualDistanceMeters = 0;

  runTripPlannedRouteTransitionStartLatLng =
    null;
}

function getRunTripActiveLegIndex() {
  const legCoordinates =
    latestRunTripRouteSummary?.legCoordinates;

  if (
    !Array.isArray(legCoordinates) ||
    legCoordinates.length === 0
  ) {
    return -1;
  }

  return Math.max(
    0,
    Math.min(
      legCoordinates.length - 1,
      Math.floor(
        Number(runTripNextWaypointIndex) || 0
      )
    )
  );
}

function prepareRunTripPlannedRouteProgressMetrics() {
  const legCoordinates =
    latestRunTripRouteSummary?.legCoordinates;

  const activeLegIndex =
    getRunTripActiveLegIndex();

  if (
    activeLegIndex < 0 ||
    !Array.isArray(legCoordinates)
  ) {
    resetRunTripPlannedRouteProgress();
    return null;
  }

  const activeLeg =
    legCoordinates[activeLegIndex];

  if (
    !Array.isArray(activeLeg) ||
    activeLeg.length < 2
  ) {
    resetRunTripPlannedRouteProgress();
    return null;
  }

  /*
    같은 leg를 계속 이동 중이라면
    매 GPS 샘플마다 누적 거리 배열을 다시 계산하지 않는다.
  */
  if (
    runTripPlannedRouteProgressMetrics &&
    runTripPlannedRouteProgressLegIndex ===
      activeLegIndex &&
    runTripPlannedRouteProgressLegReference ===
      activeLeg
  ) {
    return runTripPlannedRouteProgressMetrics;
  }

  const metrics =
    buildRunTripNavigationRouteMetrics(
      activeLeg
    );

  if (!metrics) {
    resetRunTripPlannedRouteProgress();
    return null;
  }

  runTripPlannedRouteProgressMetrics =
    metrics;

  runTripPlannedRouteProgressLegIndex =
    activeLegIndex;

  runTripPlannedRouteProgressLegReference =
    activeLeg;

  runTripPlannedRouteProgressProjection =
    null;

  return metrics;
}

function projectRunTripPointToActiveLeg(
  latitude,
  longitude,
  options = {}
) {
  const metrics =
    prepareRunTripPlannedRouteProgressMetrics();

  if (!metrics) {
    return null;
  }

  return projectRunTripPointToRoute(
    latitude,
    longitude,
    {
      ...options,
      metrics: metrics
    }
  );
}
function getRunTripPlannedRouteSearchEndIndex(
  metrics,
  maxRouteDistanceMeters
) {
  if (
    !metrics ||
    !Array.isArray(metrics.points) ||
    metrics.points.length < 2 ||
    !Array.isArray(
      metrics.cumulativeDistances
    )
  ) {
    return 0;
  }

  const maxSegmentIndex =
    metrics.points.length - 2;

  const targetDistance =
    Math.max(
      0,
      Number(maxRouteDistanceMeters) || 0
    );

  let endIndex = 0;

  for (
    let index = 0;
    index <= maxSegmentIndex;
    index++
  ) {
    endIndex = index;

    const segmentEndDistance =
      Number(
        metrics.cumulativeDistances[
          index + 1
        ]
      ) || 0;

    if (
      segmentEndDistance >=
      targetDistance
    ) {
      break;
    }
  }

  return Math.max(
    0,
    Math.min(
      maxSegmentIndex,
      endIndex
    )
  );
}
function updateRunTripPlannedRouteProgressProjection(
  latitude,
  longitude,
  options = {}
) {
  const metrics =
    prepareRunTripPlannedRouteProgressMetrics();

  const previousProjection =
    runTripPlannedRouteProgressProjection;

  if (!metrics) {
    return previousProjection;
  }

  const projectionOptions = {
    ...options
  };

  let maxForwardRouteProgressMeters =
    null;

  const hasExplicitSearchRange =
    Number.isFinite(
      Number(options.startIndex)
    ) ||
    Number.isFinite(
      Number(options.endIndex)
    );

  /*
    일반 GPS 진행에서는 전체 active leg를 매번 검색하지 않는다.

    현재 진행 위치 주변만 검색해야
    왕복·교차 경로에서 공간적으로 가까운
    먼 미래 구간으로 갑자기 점프하는 것을 막을 수 있다.

    테스트나 일시정지 후 재개 단계에서는
    allowFullRouteSearch:true로 이 제한을 해제할 수 있다.
  */
  if (
    !hasExplicitSearchRange &&
    options.allowFullRouteSearch !== true
  ) {
    if (previousProjection) {
      const actualDistanceSinceLastProjection =
        Math.max(
          0,
          (
            Number(
              runTripActualDistanceMeters
            ) || 0
          ) -
          (
            Number(
              runTripPlannedRouteProgressActualDistanceMeters
            ) || 0
          )
        );

      maxForwardRouteProgressMeters =
        Math.max(
          RUNTRIP_PLANNED_ROUTE_MIN_FORWARD_SEARCH_METERS,

          actualDistanceSinceLastProjection *
            RUNTRIP_PLANNED_ROUTE_FORWARD_DISTANCE_MULTIPLIER +
            RUNTRIP_PLANNED_ROUTE_FORWARD_BUFFER_METERS
        );

      const searchStartIndex =
        Math.max(
          0,
          Math.floor(
            Number(
              previousProjection
                .routeSegmentIndex
            ) || 0
          ) -
          RUNTRIP_PLANNED_ROUTE_BACKTRACK_SEGMENTS
        );

      const maximumRouteDistance =
        previousProjection
          .routeDistanceMeters +
        maxForwardRouteProgressMeters;

      const searchEndIndex =
        getRunTripPlannedRouteSearchEndIndex(
          metrics,
          maximumRouteDistance
        );

      projectionOptions.startIndex =
        searchStartIndex;

      projectionOptions.endIndex =
        Math.max(
          searchStartIndex,
          searchEndIndex
        );
    } else {
      /*
        새 leg의 첫 GPS는 경로 앞부분에서만 찾는다.
        출발점 근처에 미래 귀환 경로가 지나가더라도
        먼 미래 구간을 선택하지 않는다.
      */
      projectionOptions.startIndex = 0;

      projectionOptions.endIndex =
        getRunTripPlannedRouteSearchEndIndex(
          metrics,
          RUNTRIP_PLANNED_ROUTE_INITIAL_SEARCH_METERS
        );
    }
  }

  const projection =
    projectRunTripPointToRoute(
      latitude,
      longitude,
      {
        ...projectionOptions,
        metrics: metrics
      }
    );

  if (!projection) {
    return previousProjection;
  }

  const maxDistanceToRouteMeters =
    Number.isFinite(
      Number(
        options.maxDistanceToRouteMeters
      )
    )
      ? Math.max(
          0,
          Number(
            options.maxDistanceToRouteMeters
          )
        )
      : RUNTRIP_OFF_ROUTE_TRIGGER_METERS;

  /*
    경로에서 멀리 벗어난 GPS는
    예정 경로 소거 위치에 반영하지 않는다.
  */
  if (
    projection.distanceToRouteMeters >
    maxDistanceToRouteMeters
  ) {
    return previousProjection;
  }

  /*
    이미 지나온 경로가 GPS 흔들림 때문에
    다시 살아나는 것을 막는다.
  */
  if (
    previousProjection &&
    projection.routeDistanceMeters <=
      previousProjection.routeDistanceMeters
  ) {
    return previousProjection;
  }

  /*
    검색 선분 하나가 매우 길더라도
    허용된 실제 이동 범위를 크게 넘어서
    앞으로 점프하지 못하게 한 번 더 확인한다.
  */
  if (
    previousProjection &&
    Number.isFinite(
      maxForwardRouteProgressMeters
    )
  ) {
    const forwardProgressMeters =
      projection.routeDistanceMeters -
      previousProjection.routeDistanceMeters;

    if (
      forwardProgressMeters >
      maxForwardRouteProgressMeters + 15
    ) {
      return previousProjection;
    }
  }

  runTripPlannedRouteProgressProjection =
    projection;

  /*
  새 leg의 정상 projection을 확보했으므로
  경유지 전환용 임시 연결점은 더 이상 필요하지 않다.
  */
  runTripPlannedRouteTransitionStartLatLng =
     null;

     runTripPlannedRouteProgressActualDistanceMeters =
    Math.max(
      0,
      Number(
        runTripActualDistanceMeters
      ) || 0
    );

  return projection;
}

window.testFreeRunTripPlannedRouteProjection =
  function () {
    const metrics =
      prepareRunTripPlannedRouteProgressMetrics();

    if (
      !metrics ||
      metrics.points.length < 2
    ) {
      console.warn(
        'FreeRunTrip 예정 경로 투영 테스트: legCoordinates가 없습니다.'
      );

      return null;
    }

    /*
      현재 leg의 중간 선분을 하나 선택하고,
      그 선분의 정확한 중간 좌표를 테스트 위치로 사용한다.
    */
    const testSegmentIndex =
      Math.max(
        0,
        Math.floor(
          (metrics.points.length - 2) / 2
        )
      );

    const first =
      metrics.points[testSegmentIndex];

    const second =
      metrics.points[
        testSegmentIndex + 1
      ];

    const testPoint = [
      (first[0] + second[0]) / 2,
      (first[1] + second[1]) / 2
    ];

    const projection =
      projectRunTripPointToActiveLeg(
        testPoint[0],
        testPoint[1],
        {
          startIndex:
            testSegmentIndex,

          endIndex:
            testSegmentIndex
        }
      );

    const result = {
      activeLegIndex:
        runTripPlannedRouteProgressLegIndex,

      pointCount:
        metrics.points.length,

      testedSegmentIndex:
        testSegmentIndex,

      projection:
        projection,

      passed:
        Boolean(
          projection &&
          projection.routeSegmentIndex ===
            testSegmentIndex &&
          projection.distanceToRouteMeters <=
            0.5
        )
    };

    console.log(
      'FreeRunTrip 예정 경로 투영 테스트:',
      result
    );

    return result;
  };

function getRunTripRemainingLegCoordinates() {
  const legCoordinates =
    latestRunTripRouteSummary?.legCoordinates;

  const activeLegIndex =
    getRunTripActiveLegIndex();

  if (
    activeLegIndex < 0 ||
    !Array.isArray(legCoordinates)
  ) {
    return null;
  }

  const activeLeg =
    legCoordinates[activeLegIndex];

  /*
    투영값이 현재 active leg에서 계산된 값일 때만 사용한다.
    경유지 통과 후 이전 leg의 투영값이 다음 leg에 적용되는 것을 막는다.
  */
  const activeProjection =
    runTripPlannedRouteProgressLegIndex ===
      activeLegIndex &&
    runTripPlannedRouteProgressLegReference ===
      activeLeg &&
    runTripPlannedRouteProgressProjection &&
    Array.isArray(
      runTripPlannedRouteProgressProjection
        .projectedLatLng
    )
      ? runTripPlannedRouteProgressProjection
      : null;

  const remainingCoordinates = [];

  const appendRemainingPoint =
    function (point) {
      if (
        !Array.isArray(point) ||
        point.length < 2
      ) {
        return;
      }

      const normalizedPoint = [
        Number(point[0]),
        Number(point[1])
      ];

      if (
        !Number.isFinite(
          normalizedPoint[0]
        ) ||
        !Number.isFinite(
          normalizedPoint[1]
        )
      ) {
        return;
      }

      const previousPoint =
        remainingCoordinates[
          remainingCoordinates.length - 1
        ];

      /*
        현재 leg의 마지막 점과 다음 leg의 첫 점이 같을 때
        중복 좌표가 들어가지 않도록 한다.
      */
      if (
        previousPoint &&
        isSameRunTripLatLng(
          previousPoint,
          normalizedPoint
        )
      ) {
        return;
      }

      remainingCoordinates.push(
        normalizedPoint
      );
    };
/*
  경유지 도착 직후 새 leg의 projection이 아직 없으면
  현재 GPS 위치부터 새 leg 시작점까지 경로를 연결한다.

  projection이 한 번 계산된 뒤에는
  정상적인 projection 기반 남은 경로 표시로 돌아간다.
*/
if (
  !activeProjection &&
  Array.isArray(
    runTripPlannedRouteTransitionStartLatLng
  )
) {
  appendRemainingPoint(
    runTripPlannedRouteTransitionStartLatLng
  );
}
  for (
    let legIndex = activeLegIndex;
    legIndex < legCoordinates.length;
    legIndex++
  ) {
    const leg =
      legCoordinates[legIndex];

    if (
      !Array.isArray(leg) ||
      leg.length < 2
    ) {
      continue;
    }

    let startPointIndex = 0;

    /*
      현재 active leg만 투영 위치에서 시작한다.
      이후의 미래 leg들은 원본 전체를 그대로 유지한다.
    */
    if (
      legIndex === activeLegIndex &&
      activeProjection
    ) {
      const projectedSegmentIndex =
        Math.max(
          0,
          Math.min(
            leg.length - 2,
            Math.floor(
              Number(
                activeProjection
                  .routeSegmentIndex
              ) || 0
            )
          )
        );

      appendRemainingPoint(
        activeProjection.projectedLatLng
      );

      /*
        투영 위치가 선분 i와 i+1 사이에 있으므로
        이후에는 i+1 좌표부터 이어 붙인다.
      */
      startPointIndex =
        projectedSegmentIndex + 1;
    }

    for (
      let pointIndex = startPointIndex;
      pointIndex < leg.length;
      pointIndex++
    ) {
      appendRemainingPoint(
        leg[pointIndex]
      );
    }
  }

  return remainingCoordinates;
}

function updateRunTripFollowingPlannedRoute() {
  if (!isRunTripFollowing) {
    return;
  }

  const hasLegCoordinates =
    Array.isArray(
      latestRunTripRouteSummary
        ?.legCoordinates
    ) &&
    latestRunTripRouteSummary
      .legCoordinates.length > 0;

  const remainingRoute =
    getRunTripRemainingLegCoordinates();

  if (
    Array.isArray(remainingRoute) &&
    remainingRoute.length >= 2
  ) {
    updateMapboxRunTripPlannedRoute(
      remainingRoute
    );

    return;
  }

  /*
    정상적인 legCoordinates가 있는데 남은 점이 2개 미만이면
    현재 leg의 끝에 도달한 것이므로 전체 경로를 다시 살리지 않고
    실행 지도에서 예정 경로를 비운다.
  */
  if (hasLegCoordinates) {
    clearMapboxRunTripPlannedRoute();
    return;
  }

  /*
    구버전 복구 데이터처럼 legCoordinates가 없는 경우에만
    전체 예정 경로를 fallback으로 표시한다.
  */
  if (
    latestRunTripRouteSummary &&
    Array.isArray(
      latestRunTripRouteSummary.coordinates
    )
  ) {
    updateMapboxRunTripPlannedRoute(
      latestRunTripRouteSummary.coordinates
    );

    return;
  }

  clearMapboxRunTripPlannedRoute();
}
function updateMapboxRunTripActualRoute() {
  if (!freeRunTripMapboxMainMap) {
    return;
  }

  if (!mapboxRunTripActualRouteSourceReady) {
    initializeMapboxRunTripActualRouteLayer();
  }

  if (!mapboxRunTripActualRouteSourceReady) {
    return;
  }

  const source =
    freeRunTripMapboxMainMap.getSource(
      MAPBOX_RUNTRIP_ACTUAL_ROUTE_SOURCE_ID
    );

  if (!source) {
    return;
  }

  const mapboxSegments =
    runTripActualRouteSegments
      .filter(function (segment) {
        return (
          Array.isArray(segment) &&
          segment.length >= 2
        );
      })
      .map(function (segment) {
        return segment
          .filter(function (point) {
            return (
              Array.isArray(point) &&
              point.length >= 2 &&
              Number.isFinite(
                Number(point[0])
              ) &&
              Number.isFinite(
                Number(point[1])
              )
            );
          })
          .map(function (point) {
            return [
              Number(point[1]),
              Number(point[0])
            ];
          });
      })
      .filter(function (segment) {
        return segment.length >= 2;
      });

  source.setData({
    type: 'Feature',
    properties: {},
    geometry: {
      type: 'MultiLineString',
      coordinates: mapboxSegments
    }
  });
}

function clearMapboxRunTripActualRoute() {
  if (
    !freeRunTripMapboxMainMap ||
    !mapboxRunTripActualRouteSourceReady
  ) {
    return;
  }

  const source =
    freeRunTripMapboxMainMap.getSource(
      MAPBOX_RUNTRIP_ACTUAL_ROUTE_SOURCE_ID
    );

  if (!source) {
    return;
  }

  source.setData({
    type: 'Feature',
    properties: {},
    geometry: {
      type: 'MultiLineString',
      coordinates: []
    }
  });
}
const runTripPreviewLayer = L.layerGroup().addTo(map);
let runTripRouteRequestId = 0;
let isRunTripRoutePreviewLoading = false;
let latestRunTripRouteSummary = null;
let isRunTripConfirmed = false;
const runTripEditorCard = runTripPanel.querySelector(
  '.runtrip-editor-card'
);

const runTripEditorHeader = runTripPanel.querySelector(
  '.runtrip-editor-header'
);

const runTripConfirmedSummary = document.createElement('section');

runTripConfirmedSummary.id = 'runTripConfirmedSummary';
runTripConfirmedSummary.className =
  'runtrip-confirmed-summary hidden';

runTripConfirmedSummary.innerHTML = `
  <div class="runtrip-confirmed-route">
    <div class="runtrip-confirmed-place">
      <span class="runtrip-confirmed-dot start-dot">S</span>

      <strong id="confirmedRunTripOrigin">
        출발지
      </strong>
    </div>

    <div
      id="confirmedRunTripWaypointRow"
      class="runtrip-confirmed-place"
    >
      <span class="runtrip-confirmed-dot waypoint-dot">↕</span>

      <strong id="confirmedRunTripWaypoints">
        경유지 없음
      </strong>
    </div>

    <div class="runtrip-confirmed-place">
      <span class="runtrip-confirmed-dot destination-dot">D</span>

      <strong id="confirmedRunTripDestination">
        도착지
      </strong>
    </div>
  </div>

  <div class="runtrip-confirmed-metrics">
    <div>
      <span>예상 거리</span>
      <strong id="confirmedRunTripDistance">0.0km</strong>
    </div>

    <div>
      <span>예상 시간</span>
      <strong id="confirmedRunTripDuration">0분</strong>
    </div>
  </div>

  <div class="runtrip-follow-actions">
    <button
      id="startRunTripFollowBtn"
      class="runtrip-follow-btn"
      type="button"
    >
      RUNTRIP 시작
    </button>
  </div>
`;

runTripEditorHeader.insertAdjacentElement(
  'afterend',
  runTripConfirmedSummary
);

const runTripDashboard = document.createElement('section');

runTripDashboard.id = 'runTripDashboard';
runTripDashboard.className = 'runtrip-dashboard hidden';

runTripDashboard.innerHTML = `
    <div class="runtrip-dashboard-top">
    <div id="runTripDashboardBackSlot"></div>

    <strong id="runTripDashboardGps" hidden>
      GPS 연결 준비
    </strong>

    <button
      id="runTripDashboardFollowState"
      class="runtrip-dashboard-follow-state"
      type="button"
      aria-label="현재 위치로 이동하고 따라가기"
      title="현재 위치로 이동하고 따라가기"
      aria-pressed="true"
    >
      <svg
        viewBox="0 0 24 24"
        width="24"
        height="24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        aria-hidden="true"
        focusable="false"
      >
        <circle cx="12" cy="12" r="7" />
        <circle
          cx="12"
          cy="12"
          r="2"
          fill="currentColor"
          stroke="none"
        />
        <path d="M12 2v3m0 14v3M2 12h3m14 0h3" />
      </svg>
    </button>
  </div>


  <div class="runtrip-dashboard-timer-card">
    <span>경과 시간</span>

    <strong id="runTripDashboardTimer">
      00:00
    </strong>
  </div>

  <div class="runtrip-dashboard-distance-card">
    <span>실제 이동 거리</span>

    <strong id="runTripDashboardDistance">
      0.00 km
    </strong>
  </div>

    <div class="runtrip-dashboard-stats">
  <div>
    <span>평균 Pace</span>
    <strong id="runTripDashboardAveragePace">
      --'--"
    </strong>
  </div>

  <div>
    <span>전체 거리</span>
    <strong id="runTripDashboardPlannedDistance">
      0.0 km
    </strong>
  </div>

  <div>
    <span>칼로리</span>
    <strong id="runTripDashboardCalories">
      0 kcal
    </strong>
  </div>

  <div>
    <span>고도 상승</span>
    <strong id="runTripDashboardElevationGain">
      0 m
    </strong>
  </div>

  <div>
    <span>심박수</span>
    <strong id="runTripDashboardHeartRate">
      -- bpm
    </strong>
  </div>

  <div>
    <span>케이던스</span>
    <strong id="runTripDashboardCadence">
      -- spm
    </strong>
  </div>
</div>

  <div class="runtrip-dashboard-actions">
    <button
      id="pauseRunTripBtn"
      class="runtrip-dashboard-pause-btn"
      type="button"
    >
      일시정지
    </button>

    <button
      id="endRunTripBtn"
      class="runtrip-dashboard-end-btn"
      type="button"
    >
      RUNTRIP 종료
    </button>
  </div>
`;

runTripEditorHeader.insertAdjacentElement(
  'afterend',
  runTripDashboard
);

// 기존 뒤로가기 버튼을 러닝 정보창 상단으로 이동
const runTripDashboardBackSlot = document.getElementById(
  'runTripDashboardBackSlot'
);

const runTripNavigationBackButton = document.getElementById(
  'runTripShowNavigation'
);

if (
  runTripDashboardBackSlot &&
  runTripNavigationBackButton
) {
  runTripDashboardBackSlot.appendChild(
    runTripNavigationBackButton
  );
}
const runTripDashboardTimer = document.getElementById(
  'runTripDashboardTimer'
);

const runTripDashboardDistance = document.getElementById(
  'runTripDashboardDistance'
);

const runTripDashboardAveragePace = document.getElementById(
  'runTripDashboardAveragePace'
);

const runTripDashboardPlannedDistance = document.getElementById(
  'runTripDashboardPlannedDistance'
);
const runTripDashboardCalories = document.getElementById(
  'runTripDashboardCalories'
);

const runTripDashboardElevationGain = document.getElementById(
  'runTripDashboardElevationGain'
);

const runTripDashboardHeartRate = document.getElementById(
  'runTripDashboardHeartRate'
);

const runTripDashboardCadence = document.getElementById(
  'runTripDashboardCadence'
);
const runTripDashboardGps = document.getElementById(
  'runTripDashboardGps'
);

const runTripDashboardFollowState = document.getElementById(
  'runTripDashboardFollowState'
);

const pauseRunTripBtn = document.getElementById(
  'pauseRunTripBtn'
);

const endRunTripBtn = document.getElementById(
  'endRunTripBtn'
);
const runTripConfirmedRoute =
  runTripConfirmedSummary.querySelector(
    '.runtrip-confirmed-route'
  );
const confirmedRunTripOrigin = document.getElementById(
  'confirmedRunTripOrigin'
);

const confirmedRunTripWaypointRow = document.getElementById(
  'confirmedRunTripWaypointRow'
);

const confirmedRunTripWaypoints = document.getElementById(
  'confirmedRunTripWaypoints'
);

const confirmedRunTripDestination = document.getElementById(
  'confirmedRunTripDestination'
);

const confirmedRunTripDistance = document.getElementById(
  'confirmedRunTripDistance'
);

const confirmedRunTripDuration = document.getElementById(
  'confirmedRunTripDuration'
);

const startRunTripFollowBtn = document.getElementById(
  'startRunTripFollowBtn'
);

let isRunTripFollowing = false;
let runTripFollowWatchId = null;
let runTripFollowMarker = null;
let mapboxRunTripFollowMarker = null;
let isRunTripPaused = false;
let isRunTripCountdownActive = false;
let isRunTripMapFollowing = true;
let runTripFollowZoomLevel = 15.2;
/*
  RunTrip heading-up 지도 V1
  - 스마트폰 방향 센서 기준으로 Mapbox bearing 회전
  - 제자리 회전에도 지도 방향 반영
  - 0° / 360° 경계 보정
  - 작은 센서 떨림 무시
  - iPhone Safari 방향 센서 권한 처리
*/
let runTripHeadingPermissionState =
  'unknown';

let runTripHeadingListenerActive =
  false;

let runTripRawHeadingDegrees =
  null;

let runTripSmoothedHeadingDegrees =
  null;

let runTripLastAppliedHeadingDegrees =
  null;

let runTripLastHeadingUpdateAt =
  0;

const RUNTRIP_HEADING_SMOOTHING_FACTOR =
  0.22;

const RUNTRIP_HEADING_SENSOR_DEAD_ZONE_DEGREES =
  2.5;

const RUNTRIP_HEADING_MAP_DEAD_ZONE_DEGREES =
  1.2;

const RUNTRIP_HEADING_MIN_UPDATE_INTERVAL_MS =
  70;

const RUNTRIP_HEADING_MAX_COMPASS_ACCURACY_DEGREES =
  45;
let runTripMapPinchZoomActive = false;
let runTripMapPinchZoomReleaseTimer = null;
let hasRunTripArrivalNotified = false;
let isRunTripCompletionInProgress = false;
let runTripRecentPositions = [];
let runTripLastGpsTimestamp = null;
let runTripNextWaypointIndex = 0;
let runTripWaypointArrivalHits = 0;
let runTripDestinationArrivalHits = 0;
let runTripClosestDestinationDistance = Infinity;
let activeRunTripCheckpointNotice = null;

/*
  경유지 도착 알림이 표시되는 동안
  다음 leg의 Mapbox maneuver step을
  stepIndex 0에서 안전하게 대기시킨다.
*/
let runTripNavigationCheckpointHold = false;

let completedRunTripRecordId = null;

const RUNTRIP_NOTICE_VISIBLE_DISTANCE_METERS = 50;
const RUNTRIP_NOTICE_DISMISS_DISTANCE_METERS = 60;
const RUNTRIP_ARRIVAL_DISTANCE_METERS = 20;
const RUNTRIP_ARRIVAL_MAX_ACCURACY_METERS = 40;
const RUNTRIP_ARRIVAL_MIN_DISTANCE_METERS = 50;
const RUNTRIP_ARRIVAL_MIN_ELAPSED_SECONDS = 120;
const RUNTRIP_WAYPOINT_ARRIVAL_DISTANCE_METERS = 15;
const RUNTRIP_WAYPOINT_REQUIRED_HITS = 2;
const RUNTRIP_DESTINATION_REQUIRED_HITS = 3;
const RUNTRIP_DIRECTION_ARROW_INTERVAL_METERS = 250;

let runTripElapsedSeconds = 0;
let runTripTimerInterval = null;

let runTripActualDistanceMeters = 0;
let runTripTotalElevationGain = 0;
let runTripTotalElevationLoss = 0;
let runTripElevationReferenceAltitude = null;
let runTripLastValidAltitude = null;
let runTripRecentAltitudeSamples = [];
let runTripCurrentSmoothedAltitude = null;
let runTripLastValidPosition = null;
let runTripStartTime = null;

let runTripActualRouteCoordinates = [];
let runTripActualRouteSegments = [];
let runTripActiveRouteSegment = null;
let runTripActualRouteLine = null;
let runTripActualRouteLines = [];
function frtActiveRunTripStateKey() {
  return (
    'freeRunTripActiveRunTripV1:' +
    frtRecordsState.owner
  );
}
function normalizeRunTripHeadingDegrees(
  degrees
) {
  const value =
    Number(degrees);

  if (!Number.isFinite(value)) {
    return null;
  }

  return (
    (value % 360) + 360
  ) % 360;
}

function getRunTripShortestHeadingDelta(
  fromDegrees,
  toDegrees
) {
  const from =
    normalizeRunTripHeadingDegrees(
      fromDegrees
    );

  const to =
    normalizeRunTripHeadingDegrees(
      toDegrees
    );

  if (
    from === null ||
    to === null
  ) {
    return null;
  }

  return (
    (to - from + 540) %
    360
  ) - 180;
}

function getRunTripScreenOrientationDegrees() {
  const screenAngle =
    Number(
      window.screen?.orientation?.angle
    );

  if (Number.isFinite(screenAngle)) {
    return screenAngle;
  }

  const legacyOrientation =
    Number(
      window.orientation
    );

  return Number.isFinite(
    legacyOrientation
  )
    ? legacyOrientation
    : 0;
}
function getRunTripHeadingFromOrientationEvent(
  event
) {
  if (!event) {
    return null;
  }

  /*
    iPhone Safari에서는
    webkitCompassHeading이 실제 나침반 방위각을 제공한다.

    0도   = 북쪽
    90도  = 동쪽
    180도 = 남쪽
    270도 = 서쪽
  */
  const webkitHeading =
    Number(
      event.webkitCompassHeading
    );

  if (Number.isFinite(webkitHeading)) {
    const compassAccuracy =
      Number(
        event.webkitCompassAccuracy
      );

    /*
      센서 정확도가 지나치게 나쁜 경우에는
      해당 샘플을 사용하지 않는다.
    */
    if (
      Number.isFinite(compassAccuracy) &&
      compassAccuracy >
        RUNTRIP_HEADING_MAX_COMPASS_ACCURACY_DEGREES
    ) {
      return null;
    }

    return normalizeRunTripHeadingDegrees(
      webkitHeading
    );
  }

  /*
    iPhone 전용 값이 없는 브라우저에서는
    표준 DeviceOrientationEvent의 alpha를 사용한다.

    absolute가 true인 경우에만
    북쪽 기준 방위로 사용할 수 있다.
  */
  const alpha =
    Number(
      event.alpha
    );

  if (
    !Number.isFinite(alpha) ||
    event.absolute !== true
  ) {
    return null;
  }

  /*
    alpha는 회전 방향 정의가 compass heading과 반대이므로
    360 - alpha로 변환한다.

    화면이 가로 방향일 때는
    screen orientation 값도 함께 보정한다.
  */
  return normalizeRunTripHeadingDegrees(
    360 -
    alpha +
    getRunTripScreenOrientationDegrees()
  );
}
function smoothRunTripHeadingDegrees(
  nextHeading
) {
  const normalizedNext =
    normalizeRunTripHeadingDegrees(
      nextHeading
    );

  if (normalizedNext === null) {
    return null;
  }

  if (
    !Number.isFinite(
      runTripSmoothedHeadingDegrees
    )
  ) {
    runTripSmoothedHeadingDegrees =
      normalizedNext;

    return normalizedNext;
  }

  const delta =
    getRunTripShortestHeadingDelta(
      runTripSmoothedHeadingDegrees,
      normalizedNext
    );

  if (!Number.isFinite(delta)) {
    return null;
  }

  /*
    작은 손떨림이나 센서 노이즈는
    실제 지도 회전에 반영하지 않는다.
  */
  if (
    Math.abs(delta) <
    RUNTRIP_HEADING_SENSOR_DEAD_ZONE_DEGREES
  ) {
    return (
      runTripSmoothedHeadingDegrees
    );
  }

  runTripSmoothedHeadingDegrees =
    normalizeRunTripHeadingDegrees(
      runTripSmoothedHeadingDegrees +
      delta *
        RUNTRIP_HEADING_SMOOTHING_FACTOR
    );

  return (
    runTripSmoothedHeadingDegrees
  );
}

function applyRunTripHeadingToMap(
  headingDegrees
) {
  if (
    !freeRunTripMapboxMainMap ||
    !isRunTripFollowing ||
    isRunTripPaused ||
    !isRunTripMapFollowing ||
    runTripMapPinchZoomActive
  ) {
    return;
  }

  const heading =
    normalizeRunTripHeadingDegrees(
      headingDegrees
    );

  if (heading === null) {
    return;
  }

  if (
    Number.isFinite(
      runTripLastAppliedHeadingDegrees
    )
  ) {
    const delta =
      getRunTripShortestHeadingDelta(
        runTripLastAppliedHeadingDegrees,
        heading
      );

    /*
      지도 bearing 자체도 너무 작은 변화는 무시한다.
    */
    if (
      Number.isFinite(delta) &&
      Math.abs(delta) <
        RUNTRIP_HEADING_MAP_DEAD_ZONE_DEGREES
    ) {
      return;
    }
  }

  /*
  Heading-up 내비게이션:
  스마트폰 방향이 바뀔 때 bearing만 회전시키면
  화면 offset 때문에 현재 위치 마커가 원을 그리듯 이동할 수 있다.

  따라서 현재 GPS 위치를 지도상의 고정 위치에 다시 배치하면서
  center + zoom + offset + bearing을 동시에 적용한다.
*/
if (runTripLastValidPosition) {
  centerMapboxRunTripMapOnPosition(
    [
      runTripLastValidPosition.latitude,
      runTripLastValidPosition.longitude
    ],
    {
      animate: false,
      bearing: heading
    }
  );
} else {
  /*
    아직 첫 GPS 위치를 받기 전에는
    임시로 bearing만 적용한다.
  */
  freeRunTripMapboxMainMap.setBearing(
    heading
  );
}

runTripLastAppliedHeadingDegrees =
  heading;
}
function startRunTripHeadingTracking() {
  if (runTripHeadingListenerActive) {
    return true;
  }

  if (
    typeof window.DeviceOrientationEvent ===
    'undefined'
  ) {
    runTripHeadingPermissionState =
      'unsupported';

    console.warn(
      'FreeRunTrip heading: 이 기기에서는 방향 센서를 사용할 수 없습니다.'
    );

    return false;
  }

  window.addEventListener(
    'deviceorientation',
    handleRunTripDeviceOrientation,
    true
  );

  runTripHeadingListenerActive =
    true;

  console.log(
    'FreeRunTrip heading 센서 리스너 시작'
  );

  return true;
}
function stopRunTripHeadingTracking(
  options = {}
) {
  if (runTripHeadingListenerActive) {
    window.removeEventListener(
      'deviceorientation',
      handleRunTripDeviceOrientation,
      true
    );

    runTripHeadingListenerActive =
      false;

    console.log(
      'FreeRunTrip heading 센서 리스너 종료'
    );
  }

  if (options.resetHeading === true) {
    runTripRawHeadingDegrees =
      null;

    runTripSmoothedHeadingDegrees =
      null;

    runTripLastAppliedHeadingDegrees =
      null;

    runTripLastHeadingUpdateAt =
      0;

    if (freeRunTripMapboxMainMap) {
      freeRunTripMapboxMainMap.setBearing(
        0
      );
    }
  }
}
async function requestRunTripHeadingPermission() {
  if (
    typeof window.DeviceOrientationEvent ===
    'undefined'
  ) {
    runTripHeadingPermissionState =
      'unsupported';

    return false;
  }

  const OrientationEvent =
    window.DeviceOrientationEvent;

  /*
    이미 허용된 세션이면
    다시 권한 창을 띄우지 않고
    리스너만 확인한다.
  */
  if (
    runTripHeadingPermissionState ===
    'granted'
  ) {
    startRunTripHeadingTracking();

    return true;
  }

  /*
    iPhone Safari처럼 별도 권한 요청 API가
    존재하는 브라우저의 처리.
  */
  if (
    typeof OrientationEvent.requestPermission ===
    'function'
  ) {
    try {
      let permission;

      /*
        compass heading은 북쪽 기준의 절대 방향이 필요하므로
        가능한 브라우저에서는 magnetometer까지 요청한다.
      */
      try {
        permission =
          await OrientationEvent.requestPermission(
            true
          );
      } catch (absolutePermissionError) {
        /*
          일부 Safari 버전에서는
          true 인자를 지원하지 않을 수 있으므로
          기본 requestPermission()으로 다시 시도한다.
        */
        permission =
          await OrientationEvent.requestPermission();
      }

      if (permission !== 'granted') {
        runTripHeadingPermissionState =
          'denied';

        console.warn(
          'FreeRunTrip heading 센서 권한 거부:',
          permission
        );

        return false;
      }

      runTripHeadingPermissionState =
        'granted';

      startRunTripHeadingTracking();

      console.log(
        'FreeRunTrip heading 센서 권한 허용'
      );

      return true;
    } catch (error) {
      runTripHeadingPermissionState =
        'denied';

      console.warn(
        'FreeRunTrip heading 센서 권한 요청 실패:',
        error
      );

      return false;
    }
  }

  /*
    별도 permission API가 없는 브라우저는
    이벤트 사용을 직접 시도한다.
  */
  runTripHeadingPermissionState =
    'granted';

  startRunTripHeadingTracking();

  return true;
}
function handleRunTripDeviceOrientation(
  event
) {
  if (
    !isRunTripFollowing ||
    isRunTripPaused ||
    !isRunTripMapFollowing
  ) {
    return;
  }

  const now =
    performance.now();

  /*
    센서 이벤트는 초당 매우 많이 들어올 수 있으므로
    약 70ms보다 빠른 업데이트는 무시한다.
  */
  if (
    now -
      runTripLastHeadingUpdateAt <
    RUNTRIP_HEADING_MIN_UPDATE_INTERVAL_MS
  ) {
    return;
  }

  const heading =
    getRunTripHeadingFromOrientationEvent(
      event
    );

  if (heading === null) {
    return;
  }

  runTripLastHeadingUpdateAt =
    now;

  runTripRawHeadingDegrees =
    heading;

    const smoothedHeading =
      smoothRunTripHeadingDegrees(
        heading
    );

  if (smoothedHeading === null) {
    return;
  }

  applyRunTripHeadingToMap(
     smoothedHeading
  );

    console.log(
    'FreeRunTrip heading raw:',
    {
      heading:
        Number(
          heading.toFixed(1)
        ),

      smoothedHeading:
        Number(
          smoothedHeading.toFixed(1)
        ),
        webkitCompassHeading:
        Number.isFinite(
          Number(
            event.webkitCompassHeading
          )
        )
          ? Number(
              Number(
                event.webkitCompassHeading
              ).toFixed(1)
            )
          : null,

      webkitCompassAccuracy:
        Number.isFinite(
          Number(
            event.webkitCompassAccuracy
          )
        )
          ? Number(
              Number(
                event.webkitCompassAccuracy
              ).toFixed(1)
            )
          : null,

      alpha:
        Number.isFinite(
          Number(event.alpha)
        )
          ? Number(
              Number(event.alpha)
                .toFixed(1)
            )
          : null,

      absolute:
        event.absolute === true
    }
  );
}
/* ========================================
   RunTrip 내비게이션 배너 · 음성 V1
   - Mapbox 표준 maneuver step 기반
   - ① 현재 다음 행동과 남은 거리 표시
   - ② 그다음 maneuver 미리보기 표시
   - 다음 maneuver 60m 안에서 음성 안내
======================================== */
const runTripNavigationBannerRoot = document.getElementById(
  'runTripNavigationBannerRoot'
);

const runTripNavigationPrimaryBanner = document.getElementById(
  'runTripNavigationPrimaryBanner'
);

const runTripNavigationSecondaryBanner = document.getElementById(
  'runTripNavigationSecondaryBanner'
);

const runTripNavigationPrimaryArrow = document.getElementById(
  'runTripNavigationPrimaryArrow'
);

const runTripNavigationSecondaryArrow = document.getElementById(
  'runTripNavigationSecondaryArrow'
);

const runTripNavigationPrimaryDistance = document.getElementById(
  'runTripNavigationPrimaryDistance'
);

const runTripNavigationPrimaryInstruction =
  document.getElementById(
    'runTripNavigationPrimaryInstruction'
  );

const runTripNavigationSecondaryDistance = document.getElementById(
  'runTripNavigationSecondaryDistance'
);
const runTripNavigationSecondaryInstruction =
  document.getElementById(
    'runTripNavigationSecondaryInstruction'
  );
let runTripNavigationRuntimeSegments = [];
let runTripStandardNavigationSteps = [];
let runTripStandardNavigationStepIndex = 0;
let runTripStandardNavigationClosestDistance = Infinity;
let runTripStandardNavigationDisplayedDistance = null;
let runTripVoiceStepIndex = 0;
let runTripVoiceStepMetrics = new Map();
let runTripRouteVoiceDiagnosticMode = false;

const runTripRouteVoiceController =
  window.FreeRunTripRouteVoice.createController({
    play: function (text, context) {
      return requestRunningDynamicVoice(text, {
        interrupt: false,
        isCurrent: context.isCurrent,
        signal: context.signal,
        onPlaybackStart: context.onPlaybackStart,
        waitForEnd: true
      });
    },

    isBlocked: function () {
      return (
        !isRunTripFollowing ||
        isRunTripPaused ||
        hasRunTripArrivalNotified ||
        isRunTripCompletionInProgress ||
        runTripRouteVoiceDiagnosticMode ||
        runTripIsOffRoute ||
        runTripNavigationCheckpointHold ||
        runTripArrivalVoiceToken !== null ||
        Boolean(
          activeRunTripCheckpointNotice &&
          activeRunTripCheckpointNotice.type !== 'waypoint'
        )
      );
    },

    isBusy: function () {
      return (
        freeRunTripAudioQueueRunning ||
        freeRunTripAudioQueue.length > 0 ||
        Boolean(freeRunTripRegisteredVoiceCancel) ||
        (
          !freeRunTripSharedAudioPlayer.paused &&
          !freeRunTripSharedAudioPlayer.ended
        )
      );
    }
  });
// 배너·음성·Watch가 공유할 현재 내비게이션 상태
let runTripNavigationState = null;
// RunTrip 상단 배너: navigation 또는 record
let runTripTopBannerMode = 'navigation';

function setRunTripTopBannerMode(mode) {
  if (
    !runTripPanel ||
    !runTripNavigationBannerRoot
  ) {
    return;
  }

  runTripTopBannerMode =
    mode === 'record'
      ? 'record'
      : 'navigation';

  runTripPanel.dataset.topBanner =
    runTripTopBannerMode;

  runTripNavigationBannerRoot.dataset.topBanner =
    runTripTopBannerMode;

  if (
    isRunTripFollowing &&
    isRunTripPaused &&
    runTripTopBannerMode === 'navigation'
  ) {
    showRunTripNavigationWaitingBanners();

    if (runTripNavigationPrimaryDistance) {
      runTripNavigationPrimaryDistance.textContent =
        '일시정지';
    }

    if (runTripNavigationPrimaryInstruction) {
      runTripNavigationPrimaryInstruction.textContent =
        '기록 화면에서 다시 시작을 눌러주세요';
    }

    if (runTripNavigationPrimaryBanner) {
      runTripNavigationPrimaryBanner.setAttribute(
        'aria-label',
        '일시정지 중입니다. 기록 화면에서 다시 시작을 눌러주세요'
      );
    }
  }

  positionRunTripNavigationBanners();

  if (
    runTripOffRouteBanner &&
    !runTripOffRouteBanner.classList.contains('hidden') &&
    runTripOffRouteBanner.style.display !== 'none'
  ) {
        positionRunTripOffRouteBanner();
  }

  requestAnimationFrame(function () {
    if (
      !isRunTripFollowing ||
      !isRunTripMapFollowing ||
      !freeRunTripMapboxMainMap ||
      !runTripLastValidPosition
    ) {
      return;
    }

    const latitude = Number(
      runTripLastValidPosition.latitude
    );

    const longitude = Number(
      runTripLastValidPosition.longitude
    );

    if (
      !Number.isFinite(latitude) ||
      !Number.isFinite(longitude)
    ) {
      return;
    }

    centerMapboxRunTripMapOnPosition(
      [latitude, longitude],
      {
        animate: false,
        bearing: freeRunTripMapboxMainMap.getBearing()
      }
    );
  });
}
// 상단 배너 전환 버튼 연결
document.getElementById('runTripShowRecord')
  ?.addEventListener('click', function () {
    if (!isRunTripFollowing) {
      return;
    }

    setRunTripTopBannerMode('record');
  });

document.getElementById('runTripShowNavigation')
  ?.addEventListener('click', function () {
    if (!isRunTripFollowing) {
      return;
    }

    setRunTripTopBannerMode('navigation');
  });
// 상단 배너의 좌우 스와이프 연결
function connectRunTripTopBannerSwipe(element, targetMode) {
  if (!element) {
    return;
  }

  let startTouch = null;

  element.addEventListener('touchstart', function (event) {
    startTouch = null;

    if (!isRunTripFollowing || event.touches.length !== 1) {
      return;
    }

    // 버튼과 입력창의 기본 조작은 그대로 유지
    if (
      event.target.closest(
        'button, input, textarea, select, a'
      )
    ) {
      return;
    }

    const touch = event.touches[0];

    startTouch = {
      id: touch.identifier,
      x: touch.clientX,
      y: touch.clientY
    };
  }, { passive: true });

  element.addEventListener('touchend', function (event) {
    const start = startTouch;
    startTouch = null;

    if (!start || !isRunTripFollowing) {
      return;
    }

    const touch = Array.from(event.changedTouches).find(
      item => item.identifier === start.id
    );

    if (!touch) {
      return;
    }

    const dx = touch.clientX - start.x;
    const dy = touch.clientY - start.y;

    // 짧은 터치나 세로 이동은 전환으로 처리하지 않음
    if (
      Math.abs(dx) < 45 ||
      Math.abs(dx) <= Math.abs(dy) * 1.5
    ) {
      return;
    }

    const shouldSwitch =
      (
        targetMode === 'record' &&
        runTripTopBannerMode === 'navigation' &&
        dx < 0
      ) ||
      (
        targetMode === 'navigation' &&
        runTripTopBannerMode === 'record' &&
        dx > 0
      );

    if (!shouldSwitch) {
      return;
    }

    if (event.cancelable) {
      event.preventDefault();
    }

    setRunTripTopBannerMode(targetMode);
  }, { passive: false });

  element.addEventListener('touchcancel', function () {
    startTouch = null;
  }, { passive: true });
}

connectRunTripTopBannerSwipe(
  runTripNavigationBannerRoot?.querySelector(
    '.runtrip-navigation-banner-stack'
  ),
  'record'
);

connectRunTripTopBannerSwipe(
  runTripEditorCard,
  'navigation'
);
let runTripNavigationRouteMetrics = null;
let runTripCurrentNavigationSegmentIndex = 0;
let runTripNavigationLastRouteProgressMeters = 0;
let runTripNavigationLastRouteSegmentIndex = 0;
let runTripNavigationHasJoinedRoute = false;
let runTripNavigationJoinedAtMs = null;
let runTripNavigationDiagnosticLastLogTime = 0;
const RUNTRIP_NAVIGATION_DIAGNOSTIC_INTERVAL_MS = 2000;
const RUNTRIP_OFF_ROUTE_JOIN_GRACE_MS = 8000;

/*
  내비게이션 경로 투영 안전장치
  - RunTrip을 출발지에서 멀리 떨어진 곳에서 시작했을 때
    가장 가까운 먼 미래 경로 조각으로 잘못 투영되는 것을 막는다.
  - 예정 경로 가까이에 있고 경로 시작점 부근에 있을 때만
    초기 경로 투영을 허용한다.
*/
const RUNTRIP_NAVIGATION_MAX_OFF_ROUTE_METERS = 45;
const RUNTRIP_NAVIGATION_JOIN_START_RADIUS_METERS = 120;

/*
  RunTrip 경로 이탈 · 복귀 안내 V1
  - 예정 경로는 재탐색하지 않는다.
  - GPS 한 번 튄 것으로 오탐하지 않도록 연속 샘플로 확정한다.
  - 기본 안내는 무조건 U턴이 아니라 "원래 경로로 돌아가세요."이다.
*/
const RUNTRIP_OFF_ROUTE_TRIGGER_METERS = 20;
const RUNTRIP_OFF_ROUTE_RECOVERY_METERS = 15;
const RUNTRIP_OFF_ROUTE_REQUIRED_HITS = 3;
const RUNTRIP_ROUTE_RECOVERY_REQUIRED_HITS = 2;

let runTripOffRouteHits = 0;
let runTripRouteRecoveryHits = 0;
let runTripIsOffRoute = false;
let runTripOffRouteAnnouncementDone = false;
let runTripOffRouteBanner = null;

function getRunTripNavigationDirectionArrow(direction) {
  return direction === 'left' ? '↰' : '↱';
}

function getRunTripNavigationDirectionLabel(direction) {
  return direction === 'left' ? '좌회전' : '우회전';
}

function ensureRunTripOffRouteBanner() {
  if (runTripOffRouteBanner) {
    return runTripOffRouteBanner;
  }

  const banner =
    document.createElement('div');

  banner.className =
    'runtrip-off-route-banner hidden';

  banner.setAttribute(
    'role',
    'alert'
  );

  banner.setAttribute(
    'aria-live',
    'assertive'
  );

  banner.style.position = 'fixed';
  banner.style.left = '50%';
  banner.style.transform = 'translateX(-50%)';
  banner.style.zIndex = '1400';
  banner.style.width = 'calc(100% - 32px)';
  banner.style.maxWidth = '398px';
  banner.style.boxSizing = 'border-box';
  banner.style.padding = '12px 14px';
  banner.style.borderRadius = '14px';
  banner.style.background = '#0f172a';
  banner.style.border = '1px solid rgba(118, 228, 210, 0.55)';
  banner.style.boxShadow = '0 8px 24px rgba(15, 23, 42, 0.24)';
  banner.style.color = '#f8fafc';
  banner.style.fontSize = '14px';
  banner.style.fontWeight = '700';
  banner.style.lineHeight = '1.45';
  banner.style.textAlign = 'center';
  banner.style.pointerEvents = 'none';

  banner.innerHTML = `
    <span
      aria-hidden="true"
      style="
        display:inline-block;
        margin-right:6px;
        color:#76e4d2;
      "
    >
      ↩
    </span>
    경로를 이탈했습니다. 원래 경로로 돌아가세요.
  `;

  document.body.appendChild(
    banner
  );

  runTripOffRouteBanner =
    banner;

  return banner;
}

function positionRunTripOffRouteBanner() {
  const banner =
    ensureRunTripOffRouteBanner();

  const executionPanel =
    getRunTripVisibleTopPanel();

  const panelBottom =
    executionPanel
      ? executionPanel.getBoundingClientRect().bottom
      : 0;

  banner.style.top =
    `${Math.max(12, Math.round(panelBottom + 10))}px`;
}

function showRunTripOffRouteBanner() {
  const banner =
    ensureRunTripOffRouteBanner();

  positionRunTripOffRouteBanner();

  banner.classList.remove(
    'hidden'
  );

  banner.style.display =
    'block';
}

function hideRunTripOffRouteBanner() {
  if (!runTripOffRouteBanner) {
    return;
  }

  runTripOffRouteBanner.classList.add(
    'hidden'
  );

  runTripOffRouteBanner.style.display =
    'none';
}

function resetRunTripOffRouteGuidance() {
  runTripOffRouteHits = 0;
  runTripRouteRecoveryHits = 0;
  runTripIsOffRoute = false;
  runTripOffRouteAnnouncementDone = false;
  hideRunTripOffRouteBanner();
}

function announceRunTripOffRoute() {
  if (
    runTripArrivalVoiceToken !== null ||
    hasRunTripArrivalNotified
  ) {
    return;
  }
  if (runTripOffRouteAnnouncementDone) {
    return;
  }

  runTripOffRouteAnnouncementDone =
    true;

  runTripRouteVoiceController.suspend('off-route');

  requestRunningDynamicVoice(
    '경로를 이탈했습니다. 원래 경로로 돌아가세요.'
  );
}

function updateRunTripOffRouteGuidance(
  projection
) {
  if (!projection) {
    return false;
  }

  const distanceToRoute =
    Math.max(
      0,
      Number(
        projection.distanceToRouteMeters
      ) || 0
    );

  if (!runTripIsOffRoute) {
    if (
      distanceToRoute >=
      RUNTRIP_OFF_ROUTE_TRIGGER_METERS
    ) {
      runTripOffRouteHits++;
    } else {
      runTripOffRouteHits = 0;
    }

    if (
      runTripOffRouteHits >=
      RUNTRIP_OFF_ROUTE_REQUIRED_HITS
    ) {
      runTripIsOffRoute = true;
      runTripRouteRecoveryHits = 0;

      showRunTripOffRouteBanner();
      announceRunTripOffRoute();
    }

    return runTripIsOffRoute;
  }

  showRunTripOffRouteBanner();

  if (
    distanceToRoute <=
    RUNTRIP_OFF_ROUTE_RECOVERY_METERS
  ) {
    runTripRouteRecoveryHits++;
  } else {
    runTripRouteRecoveryHits = 0;
  }

  if (
    runTripRouteRecoveryHits >=
    RUNTRIP_ROUTE_RECOVERY_REQUIRED_HITS
  ) {
    runTripIsOffRoute = false;
    runTripOffRouteHits = 0;
    runTripRouteRecoveryHits = 0;
    runTripOffRouteAnnouncementDone = false;

    hideRunTripOffRouteBanner();
  }

  return runTripIsOffRoute;
}

function getRunTripStandardNavigationDisplayedDistance(
  distanceMeters
) {
  const safeDistance =
    Math.max(
      0,
      Number(distanceMeters) || 0
    );

  if (
    !Number.isFinite(
      runTripStandardNavigationDisplayedDistance
    )
  ) {
    runTripStandardNavigationDisplayedDistance =
      safeDistance;

    return safeDistance;
  }

  /*
    실제 GPS 거리보다 표시 숫자가 갑자기 멀어지는 것을 완화한다.

    - 가까워지는 변화는 비교적 빠르게 반영
    - GPS 흔들림으로 거리가 다시 늘어나는 변화는 천천히 반영
  */
  const previousDistance =
    runTripStandardNavigationDisplayedDistance;

  const smoothingFactor =
    safeDistance <= previousDistance
      ? 0.65
      : 0.2;

  const smoothedDistance =
    previousDistance +
    (
      safeDistance -
      previousDistance
    ) *
    smoothingFactor;

  runTripStandardNavigationDisplayedDistance =
    smoothedDistance;

  return smoothedDistance;
}

function formatRunTripNavigationDistance(distanceMeters) {
  const safeDistance = Math.max(0, Number(distanceMeters) || 0);

  if (safeDistance >= 1000) {
    const kilometers = safeDistance / 1000;
    return `${kilometers.toFixed(kilometers >= 10 ? 0 : 1)}km`;
  }

  /*
    회전 직전 GPS 오차 때문에 0m가 표시되는 대신
    실제 안내가 살아 있는 동안에는 최소 5m로 표시한다.
  */
  const roundedMeters = safeDistance > 0
    ? Math.max(5, Math.round(safeDistance / 5) * 5)
    : 0;

  return `${roundedMeters}m`;
}

function getRunTripNavigationVoiceDistance(distanceMeters) {
  const safeDistance = Math.max(0, Number(distanceMeters) || 0);

  if (safeDistance <= 0) {
    return 0;
  }

  return Math.max(5, Math.round(safeDistance / 5) * 5);
}

function showRunTripNavigationWaitingBanners() {
  if (
    !isRunTripFollowing ||
    !runTripNavigationBannerRoot ||
    !runTripNavigationPrimaryBanner ||
    !runTripNavigationSecondaryBanner
  ) {
    return;
  }

  if (runTripNavigationPrimaryArrow) {
    runTripNavigationPrimaryArrow.textContent = '…';
  }

  if (runTripNavigationPrimaryDistance) {
    runTripNavigationPrimaryDistance.textContent = '위치 확인 중';
  }

  if (runTripNavigationPrimaryInstruction) {
    runTripNavigationPrimaryInstruction.textContent =
      '현재 위치를 확인하면 경로를 안내합니다';
  }

  if (runTripNavigationSecondaryArrow) {
    runTripNavigationSecondaryArrow.textContent = '…';
  }

  if (runTripNavigationSecondaryDistance) {
    runTripNavigationSecondaryDistance.textContent = '다음 안내';
  }

  if (runTripNavigationSecondaryInstruction) {
    runTripNavigationSecondaryInstruction.textContent =
      '이어서 이동할 경로를 안내합니다';
  }

  runTripNavigationPrimaryBanner.setAttribute(
    'aria-label',
    '현재 위치를 확인하면 경로를 안내합니다'
  );

  runTripNavigationSecondaryBanner.setAttribute(
    'aria-label',
    '다음 안내. 이어서 이동할 경로를 안내합니다'
  );

  positionRunTripNavigationBanners();

  runTripNavigationBannerRoot.classList.remove('hidden');
  runTripNavigationPrimaryBanner.classList.remove('hidden');
  runTripNavigationSecondaryBanner.classList.remove('hidden');
}
function showRunTripNavigationUnavailableBanners() {
  if (!isRunTripFollowing) {
    return;
  }

  showRunTripNavigationWaitingBanners();

  if (runTripNavigationPrimaryDistance) {
    runTripNavigationPrimaryDistance.textContent =
      '안내 확인 필요';
  }

  if (runTripNavigationPrimaryInstruction) {
    runTripNavigationPrimaryInstruction.textContent =
      '방향 안내 정보를 확인할 수 없습니다';
  }

  if (runTripNavigationSecondaryDistance) {
    runTripNavigationSecondaryDistance.textContent =
      '경로 확인';
  }

  if (runTripNavigationSecondaryInstruction) {
    runTripNavigationSecondaryInstruction.textContent =
      '지도에 표시된 예정 경로를 확인해주세요';
  }

  if (runTripNavigationPrimaryBanner) {
    runTripNavigationPrimaryBanner.setAttribute(
      'aria-label',
      '방향 안내 정보를 확인할 수 없습니다'
    );
  }

  if (runTripNavigationSecondaryBanner) {
    runTripNavigationSecondaryBanner.setAttribute(
      'aria-label',
      '지도에 표시된 예정 경로를 확인해주세요'
    );
  }
}
function hideRunTripNavigationBanners() {
  if (runTripNavigationBannerRoot) {
    runTripNavigationBannerRoot.classList.add('hidden');
  }

  if (runTripNavigationPrimaryBanner) {
    runTripNavigationPrimaryBanner.classList.add('hidden');
  }

  if (runTripNavigationSecondaryBanner) {
    runTripNavigationSecondaryBanner.classList.add('hidden');
  }
}

function positionRunTripNavigationBanners() {
  if (!runTripNavigationBannerRoot) {
    return;
  }

  runTripNavigationBannerRoot.style.top =
    'calc(env(safe-area-inset-top, 0px) + 8px)';
}

function showRunTripNavigationPrimaryBanner(
  direction,
  distanceMeters
) {
  if (
    !runTripNavigationBannerRoot ||
    !runTripNavigationPrimaryBanner ||
    !runTripNavigationPrimaryArrow ||
    !runTripNavigationPrimaryDistance
  ) {
    return;
  }

  positionRunTripNavigationBanners();

  runTripNavigationPrimaryArrow.textContent =
    getRunTripNavigationDirectionArrow(direction);

  runTripNavigationPrimaryDistance.textContent =
    formatRunTripNavigationDistance(distanceMeters);

  runTripNavigationPrimaryBanner.setAttribute(
    'aria-label',
    `${formatRunTripNavigationDistance(distanceMeters)} ${getRunTripNavigationDirectionLabel(direction)}`
  );

  runTripNavigationBannerRoot.classList.remove('hidden');
  runTripNavigationPrimaryBanner.classList.remove('hidden');
}

function showRunTripNavigationSecondaryBanner(
  direction,
  distanceMeters
) {
  if (
    !runTripNavigationBannerRoot ||
    !runTripNavigationSecondaryBanner ||
    !runTripNavigationSecondaryArrow ||
    !runTripNavigationSecondaryDistance
  ) {
    return;
  }

  positionRunTripNavigationBanners();

  runTripNavigationSecondaryArrow.textContent =
    getRunTripNavigationDirectionArrow(direction);

  runTripNavigationSecondaryDistance.textContent =
    formatRunTripNavigationDistance(distanceMeters);

  runTripNavigationSecondaryBanner.setAttribute(
    'aria-label',
    `${formatRunTripNavigationDistance(distanceMeters)} 직진 후 ${getRunTripNavigationDirectionLabel(direction)}`
  );

  runTripNavigationBannerRoot.classList.remove('hidden');
  runTripNavigationSecondaryBanner.classList.remove('hidden');
}

function buildRunTripNavigationRouteMetrics(coordinates) {
  if (!Array.isArray(coordinates) || coordinates.length < 2) {
    return null;
  }

  const points = coordinates
    .filter(function (point) {
      return (
        Array.isArray(point) &&
        point.length >= 2 &&
        Number.isFinite(Number(point[0])) &&
        Number.isFinite(Number(point[1]))
      );
    })
    .map(function (point) {
      return [Number(point[0]), Number(point[1])];
    });

  if (points.length < 2) {
    return null;
  }

  const cumulativeDistances = [0];

  for (let index = 1; index < points.length; index++) {
    const previous = points[index - 1];
    const current = points[index];

    cumulativeDistances[index] =
      cumulativeDistances[index - 1] +
      calculateDistance(
        previous[0],
        previous[1],
        current[0],
        current[1]
      );
  }

  return {
    points: points,
    cumulativeDistances: cumulativeDistances,
    totalDistanceMeters: cumulativeDistances[cumulativeDistances.length - 1]
  };
}

function projectRunTripPointToRoute(
  latitude,
  longitude,
  options = {}
) {
    const metrics =
      options.metrics ||
      runTripNavigationRouteMetrics;

  if (!metrics || metrics.points.length < 2) {
    return null;
  }

  const lat = Number(latitude);
  const lng = Number(longitude);

  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    return null;
  }

  const startIndex = Math.max(
    0,
    Math.min(
      metrics.points.length - 2,
      Number.isFinite(Number(options.startIndex))
        ? Math.floor(Number(options.startIndex))
        : 0
    )
  );

  const endIndex = Math.max(
    startIndex,
    Math.min(
      metrics.points.length - 2,
      Number.isFinite(Number(options.endIndex))
        ? Math.floor(Number(options.endIndex))
        : metrics.points.length - 2
    )
  );

  const referenceLatitudeRadians = lat * Math.PI / 180;
  const metersPerDegreeLatitude = 111320;
  const metersPerDegreeLongitude =
    111320 * Math.max(0.1, Math.cos(referenceLatitudeRadians));

  let best = null;

  for (let index = startIndex; index <= endIndex; index++) {
    const first = metrics.points[index];
    const second = metrics.points[index + 1];

    const ax = (first[1] - lng) * metersPerDegreeLongitude;
    const ay = (first[0] - lat) * metersPerDegreeLatitude;
    const bx = (second[1] - lng) * metersPerDegreeLongitude;
    const by = (second[0] - lat) * metersPerDegreeLatitude;

    const abx = bx - ax;
    const aby = by - ay;
    const abLengthSquared = abx * abx + aby * aby;

    const t = abLengthSquared > 0
      ? Math.max(0, Math.min(1, -(ax * abx + ay * aby) / abLengthSquared))
      : 0;

    const projectedX = ax + abx * t;
    const projectedY = ay + aby * t;
    const distanceToRoute = Math.sqrt(
      projectedX * projectedX + projectedY * projectedY
    );

    const segmentLength =
      metrics.cumulativeDistances[index + 1] -
      metrics.cumulativeDistances[index];

    const routeDistanceMeters =
      metrics.cumulativeDistances[index] +
      segmentLength * t;

    if (
      !best ||
      distanceToRoute < best.distanceToRouteMeters
    ) {
            best = {
        routeSegmentIndex: index,

        segmentProgress: t,

        routeDistanceMeters:
          routeDistanceMeters,

        remainingDistanceMeters:
          Math.max(
            0,
            metrics.totalDistanceMeters -
              routeDistanceMeters
          ),

        totalDistanceMeters:
          metrics.totalDistanceMeters,

        distanceToRouteMeters:
          distanceToRoute,

        projectedLatLng: [
          lat +
            projectedY /
              metersPerDegreeLatitude,

          lng +
            projectedX /
              metersPerDegreeLongitude
        ]
      };
    }
  }

  return best;
}

function buildRunTripNavigationRuntimeSegments(
  rawSegments,
  routeCoordinates
) {
  runTripNavigationRouteMetrics =
    buildRunTripNavigationRouteMetrics(routeCoordinates);

  if (
    !runTripNavigationRouteMetrics ||
    !Array.isArray(rawSegments)
  ) {
    return [];
  }

  const runtimeSegments = [];
  let previousEndDistance = 0;
  let previousRouteIndex = 0;

  rawSegments.forEach(function (segment) {
    const endLocation = segment?.endLocation;

    if (
      !Array.isArray(endLocation) ||
      endLocation.length < 2
    ) {
      return;
    }

    const projection = projectRunTripPointToRoute(
      Number(endLocation[0]),
      Number(endLocation[1]),
      {
        startIndex: Math.max(0, previousRouteIndex - 2)
      }
    );

    if (!projection) {
      return;
    }

    const endDistance = Math.max(
      previousEndDistance,
      projection.routeDistanceMeters
    );

    const lengthMeters = Math.max(
      0,
      endDistance - previousEndDistance
    );

    if (lengthMeters < 1) {
      previousRouteIndex = projection.routeSegmentIndex;
      previousEndDistance = endDistance;
      return;
    }

    runtimeSegments.push({
      index: runtimeSegments.length,
      startDistanceMeters: previousEndDistance,
      endDistanceMeters: endDistance,
      lengthMeters: lengthMeters,
      endAction: segment.endAction || null
    });

    previousRouteIndex = projection.routeSegmentIndex;
    previousEndDistance = endDistance;
  });

  return runtimeSegments;
}

function resetRunTripNavigationGuidance() {
  runTripRouteVoiceController.reset('navigation-reset');
  runTripVoiceStepIndex = 0;
  runTripVoiceStepMetrics.clear();
  runTripNavigationState = null;
  hideRunTripNavigationBanners();
  resetRunTripOffRouteGuidance();

  runTripStandardNavigationSteps = [];
  runTripStandardNavigationStepIndex = 0;
  runTripStandardNavigationClosestDistance = Infinity;
  runTripStandardNavigationDisplayedDistance = null;
  runTripNavigationRuntimeSegments = [];
  runTripNavigationRouteMetrics = null;
  runTripCurrentNavigationSegmentIndex = 0;
  runTripNavigationLastRouteProgressMeters = 0;
  runTripNavigationLastRouteSegmentIndex = 0;
  runTripNavigationHasJoinedRoute = false;
  runTripNavigationJoinedAtMs = null;
}

function initializeRunTripNavigationGuidance(routeSummary) {
  resetRunTripNavigationGuidance();

  if (!routeSummary) {
    return;
  }

  runTripNavigationRuntimeSegments =
    buildRunTripNavigationRuntimeSegments(
      routeSummary.navigationSegments,
      routeSummary.coordinates
    );

  positionRunTripNavigationBanners();

  console.log(
    'FreeRunTrip 내비게이션 구간 준비:',
    runTripNavigationRuntimeSegments
  );
}
function initializeRunTripNavigationForActiveLeg() {
  runTripRouteVoiceController.reset('active-leg-changed');
  runTripVoiceStepIndex = 0;
  runTripVoiceStepMetrics.clear();
  runTripNavigationState = null;

  hideRunTripNavigationBanners();
  showRunTripNavigationWaitingBanners();

  /*
  Mapbox 표준 step 내비게이션은
  현재 진행 중인 leg의 step 배열을 그대로 사용한다.

  leg가 바뀔 때 현재 maneuver 상태를 초기화하고
  새 leg의 step 0부터 다시 안내를 시작한다.
  */
  runTripStandardNavigationSteps = [];
  runTripStandardNavigationStepIndex = 0;
  runTripStandardNavigationClosestDistance = Infinity;
  runTripStandardNavigationDisplayedDistance = null;
  /*
    기존 내비게이션 상태도 안전하게 초기화한다.
    STEP 전환 작업이 완료될 때까지 남아 있는
    구버전 상태가 다음 leg에 영향을 주지 않게 한다.
  */
  runTripNavigationRuntimeSegments = [];
  runTripNavigationRouteMetrics = null;
  runTripCurrentNavigationSegmentIndex = 0;
  runTripNavigationLastRouteProgressMeters = 0;
  runTripNavigationLastRouteSegmentIndex = 0;
  runTripNavigationHasJoinedRoute = false;
  runTripNavigationJoinedAtMs = null;

  resetRunTripOffRouteGuidance();

  if (!latestRunTripRouteSummary) {
    return;
  }

  const legSteps =
    Array.isArray(
      latestRunTripRouteSummary.legSteps
    )
      ? latestRunTripRouteSummary.legSteps
      : [];

  if (legSteps.length === 0) {
    console.warn(
      'FreeRunTrip NAV: legSteps 없음'
    );

    return;
  }

  const activeLegIndex =
    Math.max(
      0,
      Math.min(
        legSteps.length - 1,
        Number(runTripNextWaypointIndex) || 0
      )
    );

  const activeSteps =
    legSteps[activeLegIndex];

  if (
    !Array.isArray(activeSteps) ||
    activeSteps.length === 0
  ) {
    console.warn(
      'FreeRunTrip NAV: 현재 leg step 없음',
      activeLegIndex
    );

    return;
  }

    runTripStandardNavigationSteps = activeSteps;

  runTripStandardNavigationStepIndex = 0;

  positionRunTripNavigationBanners();

  console.log(
    'FreeRunTrip Mapbox 표준 내비게이션 준비:',
    {
      legIndex:
        activeLegIndex,

      stepCount:
        runTripStandardNavigationSteps.length,

      firstStep:
        runTripStandardNavigationSteps[0] ||
        null
    }
  );
}
function getRunTripStandardStepTarget(
  stepIndex
) {
  const nextStep =
    runTripStandardNavigationSteps[
      stepIndex + 1
    ];

  const target =
    nextStep?.maneuver?.location;

  if (
    !Array.isArray(target) ||
    target.length < 2
  ) {
    return null;
  }

  const latitude =
    Number(target[0]);

  const longitude =
    Number(target[1]);

  if (
    !Number.isFinite(latitude) ||
    !Number.isFinite(longitude)
  ) {
    return null;
  }

  return [
    latitude,
    longitude
  ];
}

function getRunTripStandardNavigationInstruction(
  stepIndex
) {
  const nextStep =
    runTripStandardNavigationSteps[
      stepIndex + 1
    ];

  if (!nextStep) {
    return '';
  }

  return String(
    nextStep?.maneuver?.instruction ||
    ''
  ).trim();
}
function getRunTripMapboxBannerInstruction(
  step,
  remainingDistanceMeters = null
) {
  const banners = (
    Array.isArray(step?.bannerInstructions)
      ? step.bannerInstructions
      : []
  ).filter(function (banner) {
    return (
      typeof banner?.primary?.text === 'string' &&
      banner.primary.text.trim() !== '' &&
      Number.isFinite(banner.distanceAlongGeometry) &&
      banner.distanceAlongGeometry >= 0
    );
  }).sort(function (a, b) {
    return b.distanceAlongGeometry - a.distanceAlongGeometry;
  });

  // 다음 구간의 미리보기에는 첫 번째 배너를 사용한다.
  if (remainingDistanceMeters === null) {
    return banners[0] || null;
  }

  if (
    !Number.isFinite(remainingDistanceMeters) ||
    remainingDistanceMeters < 0
  ) {
    return null;
  }

  let selected = null;

  banners.forEach(function (banner) {
    if (remainingDistanceMeters <= banner.distanceAlongGeometry) {
      selected = banner;
    }
  });

  return selected;
}

function getRunTripStepRemainingDistance(
  stepIndex,
  latitude,
  longitude
) {
  const step = runTripStandardNavigationSteps[stepIndex];
  const metrics = buildRunTripNavigationRouteMetrics(step?.geometry);
  const stepDistance = Number(step?.distanceMeters);

  if (
    !Number.isFinite(latitude) ||
    !Number.isFinite(longitude) ||
    !metrics ||
    !Number.isFinite(metrics.totalDistanceMeters) ||
    metrics.totalDistanceMeters <= 0 ||
    !Number.isFinite(stepDistance) ||
    stepDistance <= 0
  ) {
    return null;
  }

  const projection = projectRunTripPointToRoute(
    latitude,
    longitude,
    { metrics }
  );

  if (
    !Number.isFinite(projection?.remainingDistanceMeters) ||
    !Number.isFinite(projection?.distanceToRouteMeters) ||
    projection.distanceToRouteMeters >
      RUNTRIP_NAVIGATION_MAX_OFF_ROUTE_METERS
  ) {
    return null;
  }

  return Math.max(0, Math.min(
    stepDistance,
    stepDistance * projection.remainingDistanceMeters /
      metrics.totalDistanceMeters
  ));
}
function getRunTripVoiceStepProjection(
  stepIndex,
  latitude,
  longitude
) {
  const step = runTripStandardNavigationSteps[stepIndex];

  if (!runTripVoiceStepMetrics.has(stepIndex)) {
    const validGeometry =
      Array.isArray(step?.geometry) &&
      step.geometry.length >= 2 &&
      step.geometry.every(function (point) {
        return (
          Array.isArray(point) &&
          point.length >= 2 &&
          Number.isFinite(point[0]) &&
          Math.abs(point[0]) <= 90 &&
          Number.isFinite(point[1]) &&
          Math.abs(point[1]) <= 180
        );
      });

    runTripVoiceStepMetrics.set(
      stepIndex,
      validGeometry
        ? buildRunTripNavigationRouteMetrics(step.geometry)
        : null
    );
  }

  const metrics = runTripVoiceStepMetrics.get(stepIndex);
  const distance = step?.distanceMeters;

  if (
    !metrics ||
    metrics.totalDistanceMeters <= 0 ||
    !Number.isFinite(distance) ||
    distance <= 0
  ) {
    return null;
  }

  const projection = projectRunTripPointToRoute(
    latitude,
    longitude,
    { metrics }
  );

  if (
    !projection ||
    !Number.isFinite(projection.remainingDistanceMeters) ||
    !Number.isFinite(projection.distanceToRouteMeters) ||
    projection.distanceToRouteMeters >
      RUNTRIP_NAVIGATION_MAX_OFF_ROUTE_METERS
  ) {
    return null;
  }

  return {
    stepIndex: stepIndex,

    distanceToRouteMeters:
      projection.distanceToRouteMeters,

    remainingDistanceMeters: Math.max(
      0,
      Math.min(
        distance,
        distance *
          projection.remainingDistanceMeters /
          metrics.totalDistanceMeters
      )
    )
  };
}

function getRunTripRouteVoiceSnapshot(
  latitude,
  longitude
) {
  if (
    !Number.isFinite(latitude) ||
    !Number.isFinite(longitude)
  ) {
    return null;
  }

  const lastCandidate = Math.min(
    runTripStandardNavigationStepIndex,
    runTripStandardNavigationSteps.length - 2
  );

  let best = null;

  for (
    let index = runTripVoiceStepIndex;
    index <= lastCandidate;
    index++
  ) {
    const projection = getRunTripVoiceStepProjection(
      index,
      latitude,
      longitude
    );

    if (!projection) {
      continue;
    }

    if (
      !best ||
      projection.distanceToRouteMeters <
        best.distanceToRouteMeters ||
      (
        projection.distanceToRouteMeters ===
          best.distanceToRouteMeters &&
        best.remainingDistanceMeters === 0
      )
    ) {
      best = projection;
    }
  }

  if (!best) {
    return null;
  }

  runTripVoiceStepIndex = best.stepIndex;

  return {
    legIndex: Math.max(
      0,
      Number(runTripNextWaypointIndex) || 0
    ),

    stepIndex: best.stepIndex,

    remainingDistanceMeters:
      best.remainingDistanceMeters,

    voiceInstructions:
      runTripStandardNavigationSteps[best.stepIndex]
        .voiceInstructions
  };
}
function buildRunTripManeuverDetail(step, banner = null) {
  if (!step) {
    return null;
  }

  const primary = banner?.primary;
  const type = String(
    primary?.type || step.maneuver?.type || ''
  ).trim().toLowerCase();
  const modifier = String(
    primary?.modifier || step.maneuver?.modifier || ''
  ).trim().toLowerCase();
  const roadName = String(step.name || '').trim();
  const rawInstruction = String(
    step.maneuver?.instruction || ''
  ).trim();

  const primaryText = typeof primary?.text === 'string'
    ? primary.text.trim()
    : '';
  const secondaryText =
    primaryText && typeof banner?.secondary?.text === 'string'
      ? banner.secondary.text.trim()
      : '';

  // secondary도 같은 회전 안내에 속하는 보충 문구다.
  const instruction = primaryText
    ? [primaryText, secondaryText].filter(Boolean).join(' ')
    : rawInstruction || '안내 문구가 제공되지 않았습니다';

  const displayData = getRunTripManeuverDisplayData(type, modifier);
  const exitNumber = Number(step.maneuver?.exit);

  return {
    type,
    modifier,
    roadName,
    rawInstruction,
    roundaboutExit:
      Number.isInteger(exitNumber) && exitNumber > 0
        ? exitNumber
        : null,
    hasCrosswalkInstruction:
      rawInstruction.includes('횡단보도'),
    arrow: displayData.arrow || '↑',
    instruction,
    instructionSource: primaryText
      ? 'bannerInstructions'
      : 'maneuver.instruction',
    bannerPrimaryText: primaryText,
    bannerSecondaryText: secondaryText,
    bannerDistanceAlongGeometry:
      Number.isFinite(banner?.distanceAlongGeometry)
        ? banner.distanceAlongGeometry
        : null
  };
}
function getRunTripNavigationState() {
  const saved = runTripNavigationState;

  const hasCurrentState =
    isRunTripFollowing &&
    saved &&
    saved.legIndex === runTripNextWaypointIndex &&
    saved.stepIndex === runTripStandardNavigationStepIndex;

  const snapshot = {
    version: 1,
    following: isRunTripFollowing,
    paused: isRunTripPaused,

    legIndex: runTripNextWaypointIndex,
    stepIndex: runTripStandardNavigationStepIndex,

    maneuverId: hasCurrentState
      ? saved.maneuverId
      : null,

    current: hasCurrentState ? saved.current : null,
    next: hasCurrentState ? saved.next : null,

    remainingDistanceMeters: hasCurrentState
      ? saved.remainingDistanceMeters
      : null,

    displayedDistanceMeters: hasCurrentState
      ? saved.displayedDistanceMeters
      : null,

    checkpoint: activeRunTripCheckpointNotice
      ? {
          type: activeRunTripCheckpointNotice.type,
          number: activeRunTripCheckpointNotice.number,
          placeName: activeRunTripCheckpointNotice.placeName
        }
      : null
  };

  // 외부에서 반환값을 수정해도 앱 내부 상태는 바뀌지 않음
  return JSON.parse(JSON.stringify(snapshot));
}

window.getRunTripNavigationState =
  getRunTripNavigationState;
function buildRunTripNavigationState(
  stepIndex,
  remainingDistanceMeters,
  displayedDistanceMeters,
  bannerRemainingDistanceMeters = null
) {
  const activeStep =
    runTripStandardNavigationSteps[stepIndex];
  const currentStep =
    runTripStandardNavigationSteps[stepIndex + 1];
  const nextStep =
    getRunTripStandardSecondaryStep(stepIndex);

  const currentBanner = Number.isFinite(bannerRemainingDistanceMeters)
    ? getRunTripMapboxBannerInstruction(
        activeStep,
        bannerRemainingDistanceMeters
      )
    : null;

  const nextBanner = nextStep
    ? getRunTripMapboxBannerInstruction(currentStep)
    : null;

  const current = buildRunTripManeuverDetail(
    currentStep,
    currentBanner
  );
  const next = buildRunTripManeuverDetail(nextStep, nextBanner);

  if (next) {
    next.distanceMeters = Math.max(
      0,
      Number(currentStep?.distanceMeters) || 0
    );
  }

  return {
    version: 1,
    maneuverId: `${runTripNextWaypointIndex}:${stepIndex}`,
    legIndex: runTripNextWaypointIndex,
    stepIndex,
    current,
    next,
    remainingDistanceMeters:
      Number.isFinite(remainingDistanceMeters)
        ? Math.max(0, remainingDistanceMeters)
        : null,
    displayedDistanceMeters:
      Number.isFinite(displayedDistanceMeters)
        ? Math.max(0, displayedDistanceMeters)
        : null,
    following: isRunTripFollowing,
    paused: isRunTripPaused,
    checkpoint: activeRunTripCheckpointNotice
      ? {
          type: activeRunTripCheckpointNotice.type,
          number: activeRunTripCheckpointNotice.number,
          placeName: activeRunTripCheckpointNotice.placeName
        }
      : null
  };
}
function getRunTripStandardNavigationDisplayInstruction(
  stepIndex
) {
  const type =
    getRunTripStandardNavigationType(
      stepIndex
    );

  const modifier =
    getRunTripStandardNavigationModifier(
      stepIndex
    );

  const rawInstruction =
    getRunTripStandardNavigationInstruction(
      stepIndex
    );

  const displayData =
    getRunTripManeuverDisplayData(
      type,
      modifier
    );

  return (
    displayData.instruction ||
    rawInstruction ||
    '경로를 따라 이동하세요'
  );
}
function getRunTripManeuverDisplayData(
  type,
  modifier
) {
  const safeType =
    String(type || '')
      .trim()
      .toLowerCase();

  const safeModifier =
    String(modifier || '')
      .trim()
      .toLowerCase();

    /*
    type 자체가 의미를 결정하는 maneuver는
    modifier보다 먼저 판단한다.
  */

  if (safeType === 'arrive') {
    return {
      arrow: '●',
      instruction: '도착지에 도착'
    };
  }

  if (
    safeType === 'roundabout' ||
    safeType === 'rotary'
  ) {
    return {
      arrow: '↻',
      instruction: '회전교차로 진입'
    };
  }

  if (safeType === 'fork') {
    if (
      safeModifier.includes('left')
    ) {
      return {
        arrow: '↖',
        instruction: '왼쪽 갈림길'
      };
    }

    if (
      safeModifier.includes('right')
    ) {
      return {
        arrow: '↗',
        instruction: '오른쪽 갈림길'
      };
    }

    return {
      arrow: '↑',
      instruction: '갈림길에서 직진'
    };
  }

  /*
    그다음 modifier 중심 maneuver를 판단한다.
  */

  if (safeModifier === 'uturn') {
    return {
      arrow: '↩',
      instruction: '유턴'
    };
  }

  if (safeModifier === 'sharp left') {
    return {
      arrow: '↰',
      instruction: '급좌회전'
    };
  }

  if (safeModifier === 'sharp right') {
    return {
      arrow: '↱',
      instruction: '급우회전'
    };
  }

  if (safeModifier === 'slight left') {
    return {
      arrow: '↖',
      instruction: '왼쪽 방향'
    };
  }

  if (safeModifier === 'slight right') {
    return {
      arrow: '↗',
      instruction: '오른쪽 방향'
    };
  }

  if (safeModifier === 'left') {
    return {
      arrow: '↰',
      instruction: '좌회전'
    };
  }

  if (safeModifier === 'right') {
    return {
      arrow: '↱',
      instruction: '우회전'
    };
  }

  if (
    safeType === 'continue' ||
    safeType === 'new name'
  ) {
    return {
      arrow: '↑',
      instruction: '직진'
    };
  }

  return {
    arrow: '↑',
    instruction: ''
  };
}
function getRunTripStandardNavigationModifier(
  stepIndex
) {
  const nextStep =
    runTripStandardNavigationSteps[
      stepIndex + 1
    ];

  return String(
    nextStep?.maneuver?.modifier ||
    ''
  )
    .trim()
    .toLowerCase();
}

function getRunTripStandardNavigationType(
  stepIndex
) {
  const nextStep =
    runTripStandardNavigationSteps[
      stepIndex + 1
    ];

  return String(
    nextStep?.maneuver?.type ||
    ''
  )
    .trim()
    .toLowerCase();
}

function getRunTripStandardSecondaryStep(
  stepIndex
) {
  const secondaryStep =
    runTripStandardNavigationSteps[
      stepIndex + 2
    ];

  if (!secondaryStep) {
    return null;
  }

  return secondaryStep;
}
function getRunTripStandardSecondaryNavigationData(
  stepIndex
) {
  const primaryStep =
    runTripStandardNavigationSteps[
      stepIndex + 1
    ];

  const secondaryStep =
    getRunTripStandardSecondaryStep(
      stepIndex
    );

  if (
    !primaryStep ||
    !secondaryStep
  ) {
    return null;
  }

  const distanceMeters =
    Math.max(
      0,
      Number(
        primaryStep.distanceMeters
      ) || 0
    );

  const type =
    String(
      secondaryStep?.maneuver?.type ||
      ''
    )
      .trim()
      .toLowerCase();

  const modifier =
    String(
      secondaryStep?.maneuver?.modifier ||
      ''
    )
      .trim()
      .toLowerCase();

  const displayData =
    getRunTripManeuverDisplayData(
      type,
      modifier
    );

  const rawInstruction =
    String(
      secondaryStep?.maneuver?.instruction ||
      ''
    ).trim();

  return {
    distanceMeters:
      distanceMeters,

    arrow:
      displayData.arrow ||
      '↑',

    instruction:
      displayData.instruction ||
      rawInstruction ||
      '직진',

    type:
      type,

    modifier:
      modifier
  };
}
function getRunTripStandardNavigationArrow(
  stepIndex
) {
  const type =
    getRunTripStandardNavigationType(
      stepIndex
    );

  const modifier =
    getRunTripStandardNavigationModifier(
      stepIndex
    );

  const displayData =
    getRunTripManeuverDisplayData(
      type,
      modifier
    );

  return (
    displayData.arrow ||
    '↑'
  );
}

function showRunTripStandardNavigationBanner(
  stepIndex,
  distanceMeters,
  bannerRemainingDistanceMeters = null
) {
  const displayedDistance =
    getRunTripStandardNavigationDisplayedDistance(
      distanceMeters
    );

  runTripNavigationState = buildRunTripNavigationState(
    stepIndex,
    distanceMeters,
    displayedDistance,
    bannerRemainingDistanceMeters
  );

  const state = runTripNavigationState;

  if (!state.current) {
    showRunTripNavigationUnavailableBanners();
    return;
  }

  if (
    !runTripNavigationBannerRoot ||
    !runTripNavigationPrimaryBanner ||
    !runTripNavigationPrimaryArrow ||
    !runTripNavigationPrimaryDistance
  ) {
    return;
  }

  positionRunTripNavigationBanners();

  runTripNavigationPrimaryArrow.textContent =
    state.current.arrow;

  runTripNavigationPrimaryDistance.textContent =
    formatRunTripNavigationDistance(
      state.displayedDistanceMeters
    );

  if (runTripNavigationPrimaryInstruction) {
    runTripNavigationPrimaryInstruction.textContent =
      state.current.instruction;
  }

  runTripNavigationPrimaryBanner.setAttribute(
    'aria-label',
    `${formatRunTripNavigationDistance(
      state.displayedDistanceMeters
    )} 앞 ${state.current.instruction}`
  );

  runTripNavigationBannerRoot.classList.remove('hidden');
  runTripNavigationPrimaryBanner.classList.remove('hidden');

  if (
    runTripNavigationSecondaryBanner &&
    runTripNavigationSecondaryArrow &&
    runTripNavigationSecondaryDistance
  ) {
    runTripNavigationSecondaryArrow.textContent =
      state.next?.arrow || '…';

    runTripNavigationSecondaryDistance.textContent =
      state.next
        ? formatRunTripNavigationDistance(
            state.next.distanceMeters
          )
        : '다음 안내';

    const nextInstruction = state.next
      ? `이후 ${state.next.instruction}`
      : '추가 방향 안내가 없습니다';

    if (runTripNavigationSecondaryInstruction) {
      runTripNavigationSecondaryInstruction.textContent =
        nextInstruction;
    }

    runTripNavigationSecondaryBanner.setAttribute(
      'aria-label',
      state.next
        ? `${formatRunTripNavigationDistance(
            state.next.distanceMeters
          )} 이동 후 ${state.next.instruction}`
        : nextInstruction
    );

    runTripNavigationSecondaryBanner.classList.remove(
      'hidden'
    );
  }

  if (
    runTripOffRouteBanner &&
    !runTripOffRouteBanner.classList.contains('hidden') &&
    runTripOffRouteBanner.style.display !== 'none'
  ) {
    positionRunTripOffRouteBanner();
  }
}
function getRunTripManeuverVoiceInstruction(
  type,
  modifier,
  fallbackInstruction = ''
) {
  const safeType =
    String(type || '')
      .trim()
      .toLowerCase();

  const safeModifier =
    String(modifier || '')
      .trim()
      .toLowerCase();

  if (
    safeType === 'roundabout' ||
    safeType === 'rotary'
  ) {
    return '회전교차로에 진입합니다';
  }

  const displayData =
    getRunTripManeuverDisplayData(
      safeType,
      safeModifier
    );

  const instruction =
    String(
      displayData.instruction ||
      fallbackInstruction ||
      ''
    ).trim();

    if (!instruction) {
    return '';
  }

  return `${instruction}입니다`;
}
window.testFreeRunTripManeuverMappings =
  function () {
    const testCases = [
      {
        name: '좌회전',
        type: 'turn',
        modifier: 'left',
        expectedArrow: '↰',
        expectedDisplay: '좌회전',
        expectedVoice: '좌회전입니다'
      },
      {
        name: '우회전',
        type: 'turn',
        modifier: 'right',
        expectedArrow: '↱',
        expectedDisplay: '우회전',
        expectedVoice: '우회전입니다'
      },
      {
        name: '완만한 좌회전',
        type: 'turn',
        modifier: 'slight left',
        expectedArrow: '↖',
        expectedDisplay: '왼쪽 방향',
        expectedVoice: '왼쪽 방향입니다'
      },
      {
        name: '완만한 우회전',
        type: 'turn',
        modifier: 'slight right',
        expectedArrow: '↗',
        expectedDisplay: '오른쪽 방향',
        expectedVoice: '오른쪽 방향입니다'
      },
      {
        name: '급좌회전',
        type: 'turn',
        modifier: 'sharp left',
        expectedArrow: '↰',
        expectedDisplay: '급좌회전',
        expectedVoice: '급좌회전입니다'
      },
      {
        name: '급우회전',
        type: 'turn',
        modifier: 'sharp right',
        expectedArrow: '↱',
        expectedDisplay: '급우회전',
        expectedVoice: '급우회전입니다'
      },
      {
        name: '유턴',
        type: 'turn',
        modifier: 'uturn',
        expectedArrow: '↩',
        expectedDisplay: '유턴',
        expectedVoice: '유턴입니다'
      },
      {
        name: '회전교차로',
        type: 'roundabout',
        modifier: 'right',
        expectedArrow: '↻',
        expectedDisplay: '회전교차로 진입',
        expectedVoice: '회전교차로에 진입합니다'
      },
      {
        name: '로터리',
        type: 'rotary',
        modifier: 'left',
        expectedArrow: '↻',
        expectedDisplay: '회전교차로 진입',
        expectedVoice: '회전교차로에 진입합니다'
      },
      {
        name: '왼쪽 갈림길',
        type: 'fork',
        modifier: 'slight left',
        expectedArrow: '↖',
        expectedDisplay: '왼쪽 갈림길',
        expectedVoice: '왼쪽 갈림길입니다'
      },
      {
        name: '오른쪽 갈림길',
        type: 'fork',
        modifier: 'right',
        expectedArrow: '↗',
        expectedDisplay: '오른쪽 갈림길',
        expectedVoice: '오른쪽 갈림길입니다'
      },
      {
        name: '갈림길 직진',
        type: 'fork',
        modifier: 'straight',
        expectedArrow: '↑',
        expectedDisplay: '갈림길에서 직진',
        expectedVoice: '갈림길에서 직진입니다'
      },
      {
        name: '직진',
        type: 'continue',
        modifier: 'straight',
        expectedArrow: '↑',
        expectedDisplay: '직진',
        expectedVoice: '직진입니다'
      },
      {
        name: '도로명 변경 직진',
        type: 'new name',
        modifier: 'straight',
        expectedArrow: '↑',
        expectedDisplay: '직진',
        expectedVoice: '직진입니다'
      },
      {
        name: '도착',
        type: 'arrive',
        modifier: 'right',
        expectedArrow: '●',
        expectedDisplay: '도착지에 도착',
        expectedVoice: '도착지에 도착입니다'
      }
    ];

    const results =
      testCases.map(function (testCase) {
        const displayData =
          getRunTripManeuverDisplayData(
            testCase.type,
            testCase.modifier
          );

        const voiceInstruction =
          getRunTripManeuverVoiceInstruction(
            testCase.type,
            testCase.modifier,
            ''
          );

        const arrowPassed =
          displayData.arrow ===
          testCase.expectedArrow;

        const displayPassed =
          displayData.instruction ===
          testCase.expectedDisplay;

        const voicePassed =
          voiceInstruction ===
          testCase.expectedVoice;

        return {
          name:
            testCase.name,

          type:
            testCase.type,

          modifier:
            testCase.modifier,

          arrow:
            displayData.arrow,

          display:
            displayData.instruction,

          voice:
            voiceInstruction,

          passed:
            arrowPassed &&
            displayPassed &&
            voicePassed
        };
      });

    const failed =
      results.filter(function (result) {
        return result.passed !== true;
      });

    console.table(results);

    const summary = {
      total:
        results.length,

      passed:
        results.length -
        failed.length,

      failed:
        failed.length,

      success:
        failed.length === 0,

      failedCases:
        failed
    };

    console.log(
      'FreeRunTrip maneuver 매핑 테스트 결과:',
      summary
    );

    return summary;
  };
function canJoinRunTripNavigationRoute(
  latitude,
  longitude,
  projection
) {
  const metrics = runTripNavigationRouteMetrics;

  if (
    !metrics ||
    !projection ||
    !Array.isArray(metrics.points) ||
    metrics.points.length === 0
  ) {
    return false;
  }

  if (
    projection.distanceToRouteMeters >
    RUNTRIP_NAVIGATION_MAX_OFF_ROUTE_METERS
  ) {
    return false;
  }

  const routeStart = metrics.points[0];

  const distanceToRouteStart = calculateDistance(
    Number(latitude),
    Number(longitude),
    Number(routeStart[0]),
    Number(routeStart[1])
  );

  return (
    Number.isFinite(distanceToRouteStart) &&
    distanceToRouteStart <=
      RUNTRIP_NAVIGATION_JOIN_START_RADIUS_METERS
  );
}

function logRunTripNavigationDiagnostic(
  label,
  data = {}
) {
  const now = Date.now();

  if (
    label === 'tick' &&
    now - runTripNavigationDiagnosticLastLogTime <
      RUNTRIP_NAVIGATION_DIAGNOSTIC_INTERVAL_MS
  ) {
    return;
  }

  if (label === 'tick') {
    runTripNavigationDiagnosticLastLogTime = now;
  }

  console.log(
    'FreeRunTrip NAV 진단:',
    label,
    data
  );
}

function updateRunTripNavigationGuidance(
  latitude,
  longitude
) {
  if (
    hasRunTripArrivalNotified ||
    isRunTripCompletionInProgress
  ) {
    runTripRouteVoiceController.suspend('completed');
    return;
  }

  const hasBlockingCheckpointNotice =
    activeRunTripCheckpointNotice &&
    activeRunTripCheckpointNotice.type !== 'waypoint';

  if (
    !isRunTripFollowing ||
    isRunTripPaused ||
    hasBlockingCheckpointNotice ||
    runTripNavigationCheckpointHold
  ) {
    runTripRouteVoiceController.suspend(
      'navigation-inactive'
    );

    if (hasBlockingCheckpointNotice) {
      hideRunTripNavigationBanners();
    }

    return;
  }

  if (
    !Array.isArray(runTripStandardNavigationSteps) ||
    runTripStandardNavigationSteps.length < 2
  ) {
    runTripRouteVoiceController.suspend(
      'steps-unavailable'
    );

    showRunTripNavigationUnavailableBanners();
    return;
  }

  const latitudeNumber = Number(latitude);
  const longitudeNumber = Number(longitude);

  if (
    !Number.isFinite(latitudeNumber) ||
    !Number.isFinite(longitudeNumber)
  ) {
    runTripRouteVoiceController.suspend(
      'position-unavailable'
    );

    return;
  }

  let target = getRunTripStandardStepTarget(
    runTripStandardNavigationStepIndex
  );

  if (!target) {
    runTripRouteVoiceController.suspend(
      'maneuver-unavailable'
    );

    showRunTripNavigationUnavailableBanners();
    return;
  }

  let distanceToTarget = calculateDistance(
    latitudeNumber,
    longitudeNumber,
    target[0],
    target[1]
  );

  runTripStandardNavigationClosestDistance =
    Math.min(
      runTripStandardNavigationClosestDistance,
      distanceToTarget
    );

  const hasPassedRunTripStandardManeuver =
    runTripStandardNavigationClosestDistance <= 30 &&
    distanceToTarget >=
      runTripStandardNavigationClosestDistance + 8;

  const canAdvanceManeuver =
    distanceToTarget <= 18 ||
    hasPassedRunTripStandardManeuver;

  if (
    canAdvanceManeuver &&
    runTripStandardNavigationStepIndex <
      runTripStandardNavigationSteps.length - 2
  ) {
    runTripStandardNavigationStepIndex++;

    runTripStandardNavigationClosestDistance =
      Infinity;

    runTripStandardNavigationDisplayedDistance =
      null;

    target = getRunTripStandardStepTarget(
      runTripStandardNavigationStepIndex
    );

    if (target) {
      distanceToTarget = calculateDistance(
        latitudeNumber,
        longitudeNumber,
        target[0],
        target[1]
      );
    }

    console.log(
      'FreeRunTrip Mapbox step 전환:',
      {
        stepIndex:
          runTripStandardNavigationStepIndex,

        nextInstruction:
          getRunTripStandardNavigationInstruction(
            runTripStandardNavigationStepIndex
          )
      }
    );
  }

  if (!target) {
    runTripRouteVoiceController.suspend(
      'maneuver-unavailable'
    );

    showRunTripNavigationUnavailableBanners();
    return;
  }

  const nextType =
    getRunTripStandardNavigationType(
      runTripStandardNavigationStepIndex
    );

  const remainingAlongRoute =
    getRunTripStepRemainingDistance(
      runTripStandardNavigationStepIndex,
      latitudeNumber,
      longitudeNumber
    );

  showRunTripStandardNavigationBanner(
    runTripStandardNavigationStepIndex,
    remainingAlongRoute ?? distanceToTarget,
    remainingAlongRoute
  );

  if (!runTripRouteVoiceDiagnosticMode) {
    runTripRouteVoiceController.update(
      getRunTripRouteVoiceSnapshot(
        latitudeNumber,
        longitudeNumber
      )
    );
  }

  console.log(
    'FreeRunTrip Mapbox 표준 NAV:',
    {
      stepIndex:
        runTripStandardNavigationStepIndex,

      stepCount:
        runTripStandardNavigationSteps.length,

      distanceToNextManeuver:
        Number(distanceToTarget.toFixed(1)),

      type:
        nextType,

      modifier:
        getRunTripStandardNavigationModifier(
          runTripStandardNavigationStepIndex
        ),

      instruction:
        getRunTripStandardNavigationInstruction(
          runTripStandardNavigationStepIndex
        )
    }
  );
}
window.getFreeRunTripStandardNavigationDebug =
  function () {
    const currentStep =
      runTripStandardNavigationSteps[
        runTripStandardNavigationStepIndex
      ] || null;

    const nextStep =
      runTripStandardNavigationSteps[
        runTripStandardNavigationStepIndex + 1
      ] || null;

    const debugState = {
      routeVoice: runTripRouteVoiceController.getState(),
      isRunTripFollowing:
        isRunTripFollowing,

      isRunTripPaused:
        isRunTripPaused,

      activeLegIndex:
        Math.max(
          0,
          Number(runTripNextWaypointIndex) || 0
        ),

      stepCount:
        runTripStandardNavigationSteps.length,

      currentStepIndex:
        runTripStandardNavigationStepIndex,

      currentStep:
        currentStep,

      nextStep:
        nextStep,

      nextManeuver:
        nextStep?.maneuver || null,

      nextInstruction:
        getRunTripStandardNavigationInstruction(
          runTripStandardNavigationStepIndex
        ),

      nextType:
        getRunTripStandardNavigationType(
          runTripStandardNavigationStepIndex
        ),

      nextModifier:
        getRunTripStandardNavigationModifier(
          runTripStandardNavigationStepIndex
        ),

      nextTarget:
        getRunTripStandardStepTarget(
          runTripStandardNavigationStepIndex
        ),

      closestDistanceMeters:
        Number.isFinite(
          runTripStandardNavigationClosestDistance
        )
          ? runTripStandardNavigationClosestDistance
          : null
    };

    console.log(
      'FreeRunTrip 표준 NAV 진단:',
      debugState
    );

    return debugState;
  };

window.getFreeRunTripHeadingDebug =
  function () {
    const debugState = {
      permissionState:
        runTripHeadingPermissionState,

      listenerActive:
        runTripHeadingListenerActive,

      isRunTripFollowing:
        isRunTripFollowing,

      isRunTripPaused:
        isRunTripPaused,

      isRunTripMapFollowing:
        isRunTripMapFollowing,

      rawHeading:
        Number.isFinite(
          runTripRawHeadingDegrees
        )
          ? Number(
              runTripRawHeadingDegrees.toFixed(1)
            )
          : null,

      smoothedHeading:
        Number.isFinite(
          runTripSmoothedHeadingDegrees
        )
          ? Number(
              runTripSmoothedHeadingDegrees.toFixed(1)
            )
          : null,

      lastAppliedHeading:
        Number.isFinite(
          runTripLastAppliedHeadingDegrees
        )
          ? Number(
              runTripLastAppliedHeadingDegrees.toFixed(1)
            )
          : null,

      mapBearing:
        freeRunTripMapboxMainMap
          ? Number(
              freeRunTripMapboxMainMap
                .getBearing()
                .toFixed(1)
            )
          : null,

      lastHeadingUpdateAt:
        Number.isFinite(
          runTripLastHeadingUpdateAt
        )
          ? Math.round(
              runTripLastHeadingUpdateAt
            )
          : null
    };

    console.log(
      'FreeRunTrip heading 진단:',
      debugState
    );

    return debugState;
  };

  window.testFreeRunTripStandardNavigationPassage =
  function () {
    if (
      !Array.isArray(
        runTripStandardNavigationSteps
      ) ||
      runTripStandardNavigationSteps.length < 3
    ) {
      console.warn(
        'FreeRunTrip NAV 테스트: step 데이터가 부족합니다.'
      );

      return null;
    }

    const originalStepIndex =
      runTripStandardNavigationStepIndex;

    const originalClosestDistance =
      runTripStandardNavigationClosestDistance;

    const originalDisplayedDistance =
      runTripStandardNavigationDisplayedDistance;

    const target =
      getRunTripStandardStepTarget(
        originalStepIndex
      );

    if (!target) {
      console.warn(
        'FreeRunTrip NAV 테스트: 다음 maneuver 위치가 없습니다.'
      );

      return null;
    }

    /*
      테스트용 GPS 좌표:
      maneuver 기준 같은 경도에서

      1) 약 25m 지점
      2) 약 40m 지점

      순서로 이동시킨다.

      25m까지 접근한 뒤
      최소 거리보다 약 15m 다시 멀어지므로

      "30m 이내 접근 후
       최소 거리보다 8m 이상 멀어짐"

      통과 조건을 만족해야 한다.
    */
    const metersPerDegreeLatitude =
      111320;

    const nearLatitude =
      target[0] +
      25 / metersPerDegreeLatitude;

    const passedLatitude =
      target[0] +
      40 / metersPerDegreeLatitude;

    const longitude =
      target[1];

    let testResult = null;

    try {
      runTripRouteVoiceDiagnosticMode = true;

      runTripStandardNavigationClosestDistance =
        Infinity;

      runTripStandardNavigationDisplayedDistance =
        null;

      console.log(
        'FreeRunTrip NAV 통과 테스트 시작:',
        {
          originalStepIndex:
            originalStepIndex,

          target:
            target,

          testSequence:
            '25m → 40m'
        }
      );

      /*
        첫 번째 가상 GPS:
        maneuver 약 25m 지점까지 접근.
      */
      updateRunTripNavigationGuidance(
        nearLatitude,
        longitude
      );

      const indexAfterNear =
        runTripStandardNavigationStepIndex;

      const closestAfterNear =
        runTripStandardNavigationClosestDistance;

      /*
        두 번째 가상 GPS:
        maneuver에서 약 40m까지 다시 멀어진다.
      */
      updateRunTripNavigationGuidance(
        passedLatitude,
        longitude
      );

      const indexAfterPassed =
        runTripStandardNavigationStepIndex;

      testResult = {
        originalStepIndex:
          originalStepIndex,

        indexAfter25Meters:
          indexAfterNear,

        closestAfter25Meters:
          Number.isFinite(
            closestAfterNear
          )
            ? Number(
                closestAfterNear.toFixed(1)
              )
            : null,

        indexAfter40Meters:
          indexAfterPassed,

        advanced:
          indexAfterPassed ===
          originalStepIndex + 1
      };

      console.log(
        'FreeRunTrip NAV 통과 테스트 결과:',
        testResult
      );

      return testResult;
    } catch (error) {
      console.error(
        'FreeRunTrip NAV 통과 테스트 실패:',
        error
      );

      return {
        originalStepIndex:
          originalStepIndex,

        advanced:
          false,

        error:
          String(
            error?.message ||
            error ||
            '알 수 없는 오류'
          )
      };
    } finally {
        runTripRouteVoiceDiagnosticMode = false;
      /*
        테스트 성공/실패 여부와 관계없이
        실제 RunTrip 상태를 반드시 원래대로 복원한다.
      */
      runTripStandardNavigationStepIndex =
        originalStepIndex;

      runTripStandardNavigationClosestDistance =
        originalClosestDistance;

      runTripStandardNavigationDisplayedDistance =
        originalDisplayedDistance;

      console.log(
        'FreeRunTrip NAV 통과 테스트 상태 복원 완료'
      );
    }
  };
  window.addEventListener('resize', function () {
  if (isRunTripFollowing) {
    positionRunTripNavigationBanners();

    if (runTripIsOffRoute) {
      positionRunTripOffRouteBanner();
    }
  }
});


function getWeightedSmoothedRunTripPosition(
  latitude,
  longitude,
  accuracy
) {
  runTripRecentPositions.push({
    latitude: Number(latitude),
    longitude: Number(longitude),
    accuracy: Math.max(1, Number(accuracy) || MAX_ACCURACY)
  });

  if (runTripRecentPositions.length > SMOOTHING_COUNT) {
    runTripRecentPositions.shift();
  }

  let latitudeSum = 0;
  let longitudeSum = 0;
  let totalWeight = 0;

  runTripRecentPositions.forEach(function (position) {
    const weight = 1 / position.accuracy;

    latitudeSum += position.latitude * weight;
    longitudeSum += position.longitude * weight;
    totalWeight += weight;
  });

  return {
    latitude: latitudeSum / totalWeight,
    longitude: longitudeSum / totalWeight
  };
}

function resetRunTripArrivalTracking() {
  removeRunTripCheckpointNotice();

  runTripNavigationCheckpointHold =
    false;

  runTripNextWaypointIndex = 0;
  runTripWaypointArrivalHits = 0;
  runTripDestinationArrivalHits = 0;
  runTripClosestDestinationDistance = Infinity;
}

function getRunTripWaypointTargets() {
  const draft = getRunTripDraft();

  return Array.isArray(draft.waypoints)
    ? draft.waypoints
        .map(function (waypoint, index) {
          return {
            index: index,
            name:
              getRunTripPlaceDisplayName(waypoint) ||
              `경유지 ${index + 1}`,
            latLng:
              getRunTripPlaceLatLng(waypoint)
          };
        })
        .filter(function (target) {
          return Array.isArray(target.latLng);
        })
    : [];
}

function getRunTripWaypointOrdinal(number) {
  const labels = [
    '첫번째',
    '두번째',
    '세번째'
  ];

  const index =
    Math.max(1, Number(number) || 1) - 1;

  return labels[index] || `${index + 1}번째`;
}

function positionRunTripCheckpointNotice(
  noticeElement = null
) {
  const notice =
    noticeElement ||
    activeRunTripCheckpointNotice?.element;

  if (!notice) {
    return;
  }

  /*
    기존 CSS의 가운데 정렬
    left: 50% + translateX(-50%)
    구조는 그대로 유지하고,
    위치만 상단에서 하단으로 변경한다.
  */
  notice.style.position = 'fixed';

  notice.style.top = 'auto';

  notice.style.bottom =
    'calc(16px + env(safe-area-inset-bottom))';

  notice.style.left = '50%';
  notice.style.right = 'auto';

  notice.style.width =
    'min(calc(100% - 28px), 402px)';

  notice.style.maxWidth = '402px';

  notice.style.marginLeft = '0';
  notice.style.marginRight = '0';

  notice.style.boxSizing =
    'border-box';

  notice.style.zIndex = '10001';
}

function removeRunTripCheckpointNotice(
  options = {}
) {
  if (
    activeRunTripCheckpointNotice &&
    activeRunTripCheckpointNotice.element
  ) {
    activeRunTripCheckpointNotice.element.remove();
  }

  activeRunTripCheckpointNotice = null;

  /*
    경유지 알림이 정상적으로 사라지면
    다음 leg의 step 0 대기를 해제한다.

    새 알림으로 교체하는 순간에는
    releaseNavigationHold:false를 사용해
    중간에 NAV가 잠깐 살아나는 것을 막는다.
  */
  if (
    options.releaseNavigationHold !== false
  ) {
    runTripNavigationCheckpointHold =
      false;
  }
}

function updateRunTripCheckpointNoticeDistance(
  latitude,
  longitude
) {
  if (
    !activeRunTripCheckpointNotice ||
    !Array.isArray(
      activeRunTripCheckpointNotice.targetLatLng
    )
  ) {
    return;
  }

  const targetLatLng =
    activeRunTripCheckpointNotice.targetLatLng;

  const distanceToNoticeTarget =
    calculateDistance(
      latitude,
      longitude,
      targetLatLng[0],
      targetLatLng[1]
    );

  activeRunTripCheckpointNotice.distanceMeters =
    distanceToNoticeTarget;

  /*
    경유지 알림은 50m 안에서 계속 유지한다.
    GPS 흔들림으로 50m 경계를 잠깐 넘는 경우 바로 닫히지 않도록
    60m를 실제 닫힘 기준으로 사용한다.
  */
  if (
    distanceToNoticeTarget >
    RUNTRIP_NOTICE_DISMISS_DISTANCE_METERS
  ) {
    removeRunTripCheckpointNotice();
  }
}

function openRunTripCheckpointCamera() {
  if (!detailCameraInput) {
    return;
  }

  pendingRunTripPhotoContext =
    getRunTripPhotoContextFromNotice();

  if (!pendingRunTripPhotoContext) {
    return;
  }

  detailCameraInput.value = '';
  detailCameraInput.click();
}

function showRunTripCheckpointNotice(options = {}) {
  removeRunTripCheckpointNotice({
    releaseNavigationHold: false
  });

  const isWaypoint =
    options.type === 'waypoint';

  /*
    경유지 도착 시에는 다음 leg의
    보행 안내 ①/②를 계속 유지한다.

    최종 도착지는 RunTrip 자체가 종료되므로
    기존처럼 내비게이션 배너를 숨긴다.
  */
  if (!isWaypoint) {
    hideRunTripNavigationBanners();
  }

  hideRunTripOffRouteBanner();

  /*
    이전에는 경유지 도착 알림이 떠 있는 동안
    다음 leg 내비게이션을 HOLD했지만,
    이제는 경유지 도착과 동시에
    다음 leg 안내를 계속 진행한다.
  */
  runTripNavigationCheckpointHold =
    false;

  const notice =
    document.createElement('div');

  notice.className =
    isWaypoint
      ? 'runtrip-arrival-notice is-waypoint'
      : 'runtrip-arrival-notice';

  notice.setAttribute('role', 'alert');
  notice.setAttribute('aria-live', 'assertive');

  const waypointNumber =
    Math.max(1, Number(options.number) || 1);

  const title = isWaypoint
    ? `${getRunTripWaypointOrdinal(waypointNumber)} 경유지에 도착했어요.`
    : '도착지에 도착했어요.';

  const placeText =
    escapePlaceSearchText(
      options.name ||
      (isWaypoint ? '경유지' : '도착지')
    );

  notice.innerHTML = `
    <div class="runtrip-arrival-notice-icon">
      ${isWaypoint ? String(waypointNumber) : '✓'}
    </div>

    <div class="runtrip-arrival-notice-content">
      <strong>
        ${title}
      </strong>

      <span class="runtrip-arrival-notice-place">
        ${placeText}
      </span>

      <div class="runtrip-arrival-notice-actions">
        <button
          class="${
            isWaypoint
              ? 'runtrip-arrival-notice-pause'
              : 'runtrip-arrival-notice-record'
          }"
          type="button"
        >
          ${isWaypoint ? '일시정지' : '기록 확인'}
        </button>

        <button
          class="runtrip-arrival-notice-photo"
          type="button"
        >
          사진 기록 남기기
        </button>
      </div>
    </div>
  `;

  document.body.appendChild(notice);

  positionRunTripCheckpointNotice(
  notice
  );

  activeRunTripCheckpointNotice = {
    element: notice,
    type: options.type || 'destination',
    number: isWaypoint ? waypointNumber : null,
    placeName:
      options.name ||
      (isWaypoint ? '경유지' : '도착지'),
    targetLatLng:
      Array.isArray(options.targetLatLng)
        ? options.targetLatLng.slice(0, 2)
        : null,
    distanceMeters: 0
  };

  if (isWaypoint) {
    announceRunTripWaypointArrival(
      waypointNumber
    );
  } else if (options.announce !== false) {
    announceRunTripDestinationThenEnd();
  }

  const pauseNoticeButton =
    notice.querySelector(
      '.runtrip-arrival-notice-pause'
    );

  const recordNoticeButton =
    notice.querySelector(
      '.runtrip-arrival-notice-record'
    );

  const photoNoticeButton =
    notice.querySelector(
      '.runtrip-arrival-notice-photo'
    );

  if (pauseNoticeButton) {
    pauseNoticeButton.addEventListener(
      'click',
      function () {
        if (
          !isRunTripFollowing ||
          isRunTripPaused
        ) {
          return;
        }

        pauseRunTripBtn.click();
      }
    );
  }

  if (recordNoticeButton) {
    recordNoticeButton.addEventListener(
      'click',
      function () {
        openCompletedRunTripRecord();
      }
    );
  }

  if (photoNoticeButton) {
    photoNoticeButton.addEventListener(
      'click',
      function () {
        openRunTripCheckpointCamera();
      }
    );
  }

  if (navigator.vibrate) {
    navigator.vibrate(
      isWaypoint
        ? [120, 70, 120]
        : [180, 80, 180]
    );
  }
}

function checkRunTripWaypointArrival(
  latitude,
  longitude,
  accuracy
) {
  if (
    !isRunTripFollowing ||
    isRunTripPaused ||
    accuracy > RUNTRIP_ARRIVAL_MAX_ACCURACY_METERS
  ) {
    return;
  }

  const targets =
    getRunTripWaypointTargets();

  if (
    runTripNextWaypointIndex >=
    targets.length
  ) {
    return;
  }

  const target =
    targets[runTripNextWaypointIndex];

  const distanceToWaypoint =
    calculateDistance(
      latitude,
      longitude,
      target.latLng[0],
      target.latLng[1]
    );

  if (
    distanceToWaypoint <=
    RUNTRIP_WAYPOINT_ARRIVAL_DISTANCE_METERS
  ) {
    runTripWaypointArrivalHits++;
  } else {
    runTripWaypointArrivalHits = 0;
  }

  if (
    runTripWaypointArrivalHits <
    RUNTRIP_WAYPOINT_REQUIRED_HITS
  ) {
    return;
  }

  console.log('FreeRunTrip ARRIVAL waypoint', {
    number: runTripNextWaypointIndex + 1,
    topBanner: runTripTopBannerMode,
    distanceMeters: distanceToWaypoint,
    accuracy: accuracy,
    arrivalHits: runTripWaypointArrivalHits,
    timestamp: new Date().toISOString()
  });
  showRunTripCheckpointNotice({
    type: 'waypoint',
    number: runTripNextWaypointIndex + 1,
    name: target.name,
    targetLatLng: target.latLng
  });

    runTripNextWaypointIndex++;
    runTripWaypointArrivalHits = 0;

resetRunTripPlannedRouteProgress();

/*
  경유지 도착 직후 다음 leg의 projection이
  아직 계산되기 전까지 현재 위치와 새 leg 시작점 사이가
  끊겨 보이지 않도록 짧은 전환 연결점을 보존한다.
*/
runTripPlannedRouteTransitionStartLatLng = [
  Number(latitude),
  Number(longitude)
];

updateRunTripFollowingPlannedRoute();
initializeRunTripNavigationForActiveLeg();

  saveActiveRunTripState();
}

function cloneRunTripRouteSegments(
  segments
) {
  if (!Array.isArray(segments)) {
    return [];
  }

  return segments
    .filter(function (segment) {
      return Array.isArray(segment);
    })
    .map(function (segment) {
      return segment
        .filter(function (point) {
          return (
            Array.isArray(point) &&
            point.length >= 2 &&
            Number.isFinite(
              Number(point[0])
            ) &&
            Number.isFinite(
              Number(point[1])
            )
          );
        })
        .map(function (point) {
          return [
            Number(point[0]),
            Number(point[1])
          ];
        });
    });
}

function createRunTripRecoveryState() {
  if (
    !isRunTripFollowing ||
    !runTripStartTime ||
    !latestRunTripRouteSummary
  ) {
    return null;
  }

  const draft = getRunTripDraft();

  return {
    version: 1,

    savedAt:
      new Date().toISOString(),

    startTime:
      runTripStartTime.toISOString(),

    elapsedSeconds:
      Math.max(
        0,
        Number(
          runTripElapsedSeconds
        ) || 0
      ),
    plannedRouteProgress: {
  activeLegIndex:
    runTripPlannedRouteProgressLegIndex >= 0
      ? runTripPlannedRouteProgressLegIndex
      : getRunTripActiveLegIndex(),

  routeSegmentIndex:
    runTripPlannedRouteProgressProjection
      ? Math.max(
          0,
          Number(
            runTripPlannedRouteProgressProjection
              .routeSegmentIndex
          ) || 0
        )
      : null,

  routeDistanceMeters:
    runTripPlannedRouteProgressProjection
      ? Math.max(
          0,
          Number(
            runTripPlannedRouteProgressProjection
              .routeDistanceMeters
          ) || 0
        )
      : null,

  projectedLatLng:
    runTripPlannedRouteProgressProjection &&
    Array.isArray(
      runTripPlannedRouteProgressProjection
        .projectedLatLng
    )
      ? [
          Number(
            runTripPlannedRouteProgressProjection
              .projectedLatLng[0]
          ),
          Number(
            runTripPlannedRouteProgressProjection
              .projectedLatLng[1]
          )
        ]
      : null,

  actualDistanceMeters:
    Math.max(
      0,
      Number(
        runTripPlannedRouteProgressActualDistanceMeters
      ) || 0
    )
},
    actualDistanceMeters:
      Math.max(
        0,
        Number(
          runTripActualDistanceMeters
        ) || 0
      ),

        isPaused:
      Boolean(
        isRunTripPaused
      ),

    pendingMood: pendingRunTripMoodContext
      ? {
          ...pendingRunTripMoodContext,
          mood: selectedPaceMood
        }
      : null,

    arrivalNotified:
      Boolean(
        hasRunTripArrivalNotified
      ),

    nextWaypointIndex:
      Math.max(
        0,
        Number(
          runTripNextWaypointIndex
        ) || 0
      ),

    photoIds:
      activeRunTripPhotoIds.slice(),

    navigationState: {
      voiceStepIndex: runTripVoiceStepIndex,
      standardStepIndex: Math.max(
        0,
        Number(runTripStandardNavigationStepIndex) || 0
      ),

  currentSegmentIndex:
    Math.max(
      0,
      Number(runTripCurrentNavigationSegmentIndex) || 0
    ),

      lastRouteProgressMeters:
        Math.max(
          0,
          Number(runTripNavigationLastRouteProgressMeters) || 0
        ),

      lastRouteSegmentIndex:
        Math.max(
          0,
          Number(runTripNavigationLastRouteSegmentIndex) || 0
        ),

      hasJoinedRoute:
        Boolean(runTripNavigationHasJoinedRoute),

      activeLegIndex:
        Math.max(
       0,
    Number(runTripNextWaypointIndex) || 0
  )
    },

    actualRouteCoordinates:
      runTripActualRouteCoordinates
        .filter(function (point) {
          return (
            Array.isArray(point) &&
            point.length >= 2
          );
        })
        .map(function (point) {
          return [
            Number(point[0]),
            Number(point[1])
          ];
        }),

    actualRouteSegments:
      cloneRunTripRouteSegments(
        runTripActualRouteSegments
      ),

        plannedRouteSummary: {
        distanceKm:
         Number(
          latestRunTripRouteSummary
            .distanceKm
         ) || 0,

      durationMinutes:
        Number(
          latestRunTripRouteSummary
            .durationMinutes
        ) || 0,

      coordinates:
  Array.isArray(
    latestRunTripRouteSummary
      .coordinates
  )
    ? latestRunTripRouteSummary
        .coordinates
        .map(function (point) {
          return [
            Number(point[0]),
            Number(point[1])
          ];
        })
    : [],

legSteps:
  Array.isArray(
    latestRunTripRouteSummary
      .legSteps
  )
    ? latestRunTripRouteSummary
        .legSteps
        .map(function (steps) {
          return Array.isArray(steps)
            ? steps.map(function (step) {
                return JSON.parse(
                  JSON.stringify(step)
                );
              })
            : [];
        })
    : [],

legCoordinates:
  Array.isArray(
    latestRunTripRouteSummary
      .legCoordinates
  )
          ? latestRunTripRouteSummary
              .legCoordinates
              .map(function (leg) {
                return Array.isArray(leg)
                  ? leg.map(function (point) {
                      return [
                        Number(point[0]),
                        Number(point[1])
                      ];
                    })
                  : [];
              })
          : [],
      legNavigationSegments:
  Array.isArray(
    latestRunTripRouteSummary
      .legNavigationSegments
  )
    ? latestRunTripRouteSummary
        .legNavigationSegments
        .map(function (segments) {
          return Array.isArray(segments)
            ? segments.map(function (segment) {
                return JSON.parse(
                  JSON.stringify(segment)
                );
              })
            : [];
        })
    : [],
      provider:
        latestRunTripRouteSummary.provider ||
        'mapbox',

      navigationSegments:
        Array.isArray(
          latestRunTripRouteSummary.navigationSegments
        )
          ? latestRunTripRouteSummary.navigationSegments.map(
              function (segment) {
                return JSON.parse(JSON.stringify(segment));
              }
            )
          : []
    },

    draft: {
      origin:
        createRunTripPlaceRecord(
          draft.origin
        ),

      destination:
        createRunTripPlaceRecord(
          draft.destination
        ),

      waypoints:
        draft.waypoints
          .map(function (
            waypoint
          ) {
            return (
              createRunTripPlaceRecord(
                waypoint
              )
            );
          })
          .filter(Boolean),

      returnToStart:
        Boolean(
          draft.returnToStart
        )
    }
  };
}

function saveActiveRunTripState() {
  const recoveryState =
    createRunTripRecoveryState();

  if (!recoveryState) {
    return;
  }

  try {
    localStorage.setItem(
      frtActiveRunTripStateKey(),
      JSON.stringify(
        recoveryState
      )
    );

    console.log(
      'RunTrip 실행 상태 저장:',
      recoveryState.savedAt
    );
  } catch (error) {
    console.error(
      'RunTrip 실행 상태 저장 실패:',
      error
    );
  }
}

function loadActiveRunTripState() {
  const savedState =
    localStorage.getItem(
      frtActiveRunTripStateKey()
    );

  if (!savedState) {
    return null;
  }

  try {
    const parsedState =
      JSON.parse(savedState);

    if (
      !parsedState ||
      parsedState.version !== 1 ||
      !parsedState.startTime ||
      !parsedState.draft ||
      !parsedState
        .plannedRouteSummary
    ) {
      throw new Error(
        '저장 데이터 형식이 올바르지 않습니다.'
      );
    }

    return parsedState;
  } catch (error) {
    console.error(
      'RunTrip 복구 데이터 읽기 실패:',
      error
    );

    localStorage.removeItem(
      frtActiveRunTripStateKey()
    );

    return null;
  }
}

function clearActiveRunTripState() {
  localStorage.removeItem(
    frtActiveRunTripStateKey()
  );

  console.log(
    'RunTrip 실행 상태 삭제'
  );
}
function restoreActiveRunTripState(
  savedState
) {
  if (
    !savedState ||
    !savedState.draft ||
    !savedState
      .plannedRouteSummary
  ) {
    return false;
  }

  const savedDraft =
    savedState.draft;

  const plannedSummary =
    savedState
      .plannedRouteSummary;

  const plannedCoordinates =
    Array.isArray(
      plannedSummary.coordinates
    )
      ? plannedSummary.coordinates
          .filter(function (point) {
            return (
              Array.isArray(point) &&
              point.length >= 2 &&
              Number.isFinite(
                Number(point[0])
              ) &&
              Number.isFinite(
                Number(point[1])
              )
            );
          })
          .map(function (point) {
            return [
              Number(point[0]),
              Number(point[1])
            ];
          })
      : [];

  const restoredStartTime =
    new Date(
      savedState.startTime
    );

  if (
    Number.isNaN(
      restoredStartTime.getTime()
    ) ||
    plannedCoordinates.length < 2 ||
    !savedDraft.origin ||
    !savedDraft.destination
  ) {
    return false;
  }

  selectedRunTripOrigin =
    savedDraft.origin;

  selectedRunTripDestination =
    savedDraft.destination;

  runTripOriginInput.value =
    getRunTripPlaceDisplayName(
      selectedRunTripOrigin
    );

  runTripDestinationInput.value =
    getRunTripPlaceDisplayName(
      selectedRunTripDestination
    );

  runTripWaypoints
    .querySelectorAll(
      '.runtrip-waypoint-row'
    )
    .forEach(function (row) {
      row.remove();
    });

  runTripWaypointCount = 0;

  const recoveredWaypoints =
    Array.isArray(
      savedDraft.waypoints
    )
      ? savedDraft.waypoints
      : [];

  recoveredWaypoints
    .slice(
      0,
      MAX_RUNTRIP_WAYPOINTS
    )
    .forEach(function (waypoint) {
      addRunTripWaypoint(
        waypoint,
        false
      );
    });

  runTripReturnToggle.checked =
    Boolean(
      savedDraft.returnToStart
    );

  if (runTripReturnToggle.checked) {
    selectedRunTripDestination =
      selectedRunTripOrigin;

    runTripDestinationInput.value =
      getRunTripPlaceDisplayName(
        selectedRunTripOrigin
      );

    isRunTripDestinationAutoSetFromOrigin = true;
  } else {
    isRunTripDestinationAutoSetFromOrigin = false;
  }

  const restoredBounds =
    L.latLngBounds(
      plannedCoordinates
    );

    latestRunTripRouteSummary = {
     distanceKm:
      Math.max(
        0,
        Number(
          plannedSummary.distanceKm
        ) || 0
      ),

    durationMinutes:
      Math.max(
        0,
        Number(
          plannedSummary
            .durationMinutes
        ) || 0
      ),

    coordinates:
      plannedCoordinates,
    legSteps:
  Array.isArray(
    plannedSummary.legSteps
  )
    ? plannedSummary.legSteps.map(
        function (steps) {
          return Array.isArray(steps)
            ? steps.map(function (step) {
                return JSON.parse(
                  JSON.stringify(step)
                );
              })
            : [];
        }
      )
    : [],
    legCoordinates:
      Array.isArray(
        plannedSummary.legCoordinates
      )
        ? plannedSummary.legCoordinates
            .map(function (leg) {
              return Array.isArray(leg)
                ? leg
                    .filter(function (point) {
                      return (
                        Array.isArray(point) &&
                        point.length >= 2 &&
                        Number.isFinite(Number(point[0])) &&
                        Number.isFinite(Number(point[1]))
                      );
                    })
                    .map(function (point) {
                      return [
                        Number(point[0]),
                        Number(point[1])
                      ];
                    })
                : [];
            })
            .filter(function (leg) {
              return leg.length >= 2;
            })
        : [],
    legNavigationSegments:
  Array.isArray(
    plannedSummary.legNavigationSegments
  )
    ? plannedSummary
        .legNavigationSegments
        .map(function (segments) {
          return Array.isArray(segments)
            ? segments.map(function (segment) {
                return JSON.parse(
                  JSON.stringify(segment)
                );
              })
            : [];
        })
    : [],
    provider:
      plannedSummary.provider ||
      'mapbox',

    navigationSegments:
      Array.isArray(
        plannedSummary.navigationSegments
      )
        ? plannedSummary.navigationSegments.map(
            function (segment) {
              return JSON.parse(JSON.stringify(segment));
            }
          )
        : [],

    bounds:
      restoredBounds
  };

  runTripStartTime =
    restoredStartTime;

  runTripElapsedSeconds =
    Math.max(
      0,
      Math.floor(
        Number(
          savedState
            .elapsedSeconds
        ) || 0
      )
    );

  runTripActualDistanceMeters =
    Math.max(
      0,
      Number(
        savedState
          .actualDistanceMeters
      ) || 0
    );

  runTripActualRouteCoordinates =
    Array.isArray(
      savedState
        .actualRouteCoordinates
    )
      ? savedState
          .actualRouteCoordinates
          .filter(function (
            point
          ) {
            return (
              Array.isArray(point) &&
              point.length >= 2 &&
              Number.isFinite(
                Number(point[0])
              ) &&
              Number.isFinite(
                Number(point[1])
              )
            );
          })
          .map(function (point) {
            return [
              Number(point[0]),
              Number(point[1])
            ];
          })
      : [];

  runTripActualRouteSegments =
    cloneRunTripRouteSegments(
      savedState
        .actualRouteSegments
    );

  runTripActiveRouteSegment =
    null;

  isRunTripFollowing = true;

  /*
    안전을 위해 복구 직후에는
    자동 측정을 시작하지 않고
    일시정지 상태로 연다.
  */
  isRunTripPaused = true;

  setRunTripTopBannerMode('record');
  /*
    복구 직후에는 도착 감지를 다시 활성화한다.
    도착 직전 페이지가 닫힌 경우에도 다음 GPS에서
    자동 종료를 다시 시도할 수 있도록 한다.
  */
  hasRunTripArrivalNotified = false;
  isRunTripCompletionInProgress = false;
  isRunTripMapFollowing = true;
  runTripFollowZoomLevel = 15.2;
  runTripNextWaypointIndex = Math.max(
    0,
    Number(savedState.nextWaypointIndex) || 0
  );
  runTripWaypointArrivalHits = 0;
  runTripDestinationArrivalHits = 0;
  runTripClosestDestinationDistance = Infinity;
  activeRunTripPhotoIds =
    Array.isArray(savedState.photoIds)
      ? savedState.photoIds.slice()
      : [];
  runTripRecentPositions = [];
  runTripLastGpsTimestamp = null;

 runTripLastValidPosition =
   null;
  resetRunTripPlannedRouteProgress();

const restoredPlannedRouteProgress =
  savedState.plannedRouteProgress;

if (
  restoredPlannedRouteProgress &&
  Number(
    restoredPlannedRouteProgress.activeLegIndex
  ) ===
    getRunTripActiveLegIndex()
) {
  const restoredProgressMetrics =
    prepareRunTripPlannedRouteProgressMetrics();

  const restoredProjectedLatLng =
    Array.isArray(
      restoredPlannedRouteProgress.projectedLatLng
    )
      ? restoredPlannedRouteProgress
          .projectedLatLng
          .slice(0, 2)
          .map(Number)
      : null;

  const restoredSegmentIndex =
    Number(
      restoredPlannedRouteProgress.routeSegmentIndex
    );

  const restoredRouteDistanceMeters =
    Number(
      restoredPlannedRouteProgress.routeDistanceMeters
    );

  if (
    restoredProgressMetrics &&
    restoredProjectedLatLng &&
    restoredProjectedLatLng.length === 2 &&
    restoredProjectedLatLng.every(
      Number.isFinite
    ) &&
    Number.isFinite(
      restoredSegmentIndex
    ) &&
    Number.isFinite(
      restoredRouteDistanceMeters
    )
  ) {
    const safeSegmentIndex =
      Math.max(
        0,
        Math.min(
          restoredProgressMetrics.points.length - 2,
          Math.floor(
            restoredSegmentIndex
          )
        )
      );

    const safeRouteDistanceMeters =
      Math.max(
        0,
        Math.min(
          restoredProgressMetrics.totalDistanceMeters,
          restoredRouteDistanceMeters
        )
      );

    runTripPlannedRouteProgressProjection = {
      routeSegmentIndex:
        safeSegmentIndex,

      segmentProgress: 0,

      routeDistanceMeters:
        safeRouteDistanceMeters,

      remainingDistanceMeters:
        Math.max(
          0,
          restoredProgressMetrics.totalDistanceMeters -
            safeRouteDistanceMeters
        ),

      totalDistanceMeters:
        restoredProgressMetrics.totalDistanceMeters,

      distanceToRouteMeters: 0,

      projectedLatLng:
        restoredProjectedLatLng
    };

    runTripPlannedRouteProgressActualDistanceMeters =
      Math.max(
        0,
        Number(
          restoredPlannedRouteProgress.actualDistanceMeters
        ) || 0
      );
  }
}
  clearRunTripMapPreview();

  L.polyline(
    plannedCoordinates,
    {
      color: '#76e4d2',
      weight: 6,
      opacity: 0.95,
      lineCap: 'round',
      lineJoin: 'round'
    }
  ).addTo(
    runTripPreviewLayer
  );
   updateRunTripFollowingPlannedRoute();
  const restoredDraft =
    getRunTripDraft();

  const restoredMarkers = [];

  const originPoint =
    getRunTripPlaceLatLng(
      restoredDraft.origin
    );

  const restoredDestinationPoint =
    getRunTripPlaceLatLng(
      restoredDraft.destination
    );

  const restoredReturnToStart =
    restoredDraft.returnToStart === true &&
    isSameRunTripLatLng(
      originPoint,
      restoredDestinationPoint
    );

  if (originPoint) {
    restoredMarkers.push({
      label: 'S',
      type: 'start',
      latLng: originPoint,
      horizontalOffset:
        restoredReturnToStart ? -19 : 0
    });
  }

  restoredDraft.waypoints
    .forEach(function (
      waypoint,
      index
    ) {
      const waypointPoint =
        getRunTripPlaceLatLng(
          waypoint
        );

      if (!waypointPoint) {
        return;
      }

      restoredMarkers.push({
        label:
          String(index + 1),

        type:
          'waypoint',

        latLng:
          waypointPoint
      });
    });

  const destinationPoint =
    restoredDestinationPoint;

  if (destinationPoint) {
    restoredMarkers.push({
      label: 'D',
      type: 'destination',
      latLng:
        destinationPoint,
      horizontalOffset:
        restoredReturnToStart ? 19 : 0
    });
  }

  restoredMarkers.forEach(
  function (marker) {
    L.marker(
      marker.latLng,
      {
        icon:
          createRunTripPreviewMarkerIcon(
            marker.label,
            marker.type,
            marker.horizontalOffset || 0
          ),

        interactive: false
      }
    ).addTo(
      runTripPreviewLayer
    );

    createMapboxRunTripPreviewMarker(
      marker.label,
      marker.type,
      marker.latLng,
      marker.horizontalOffset || 0
    );
  }
);

  const restoredActualSegments =
  runTripActualRouteSegments
    .filter(function (segment) {
      return (
        Array.isArray(segment) &&
        segment.length >= 2
      );
    });

if (
  restoredActualSegments.length === 0 &&
  runTripActualRouteCoordinates.length >= 2
) {
  restoredActualSegments.push(
    runTripActualRouteCoordinates
  );
}

restoredActualSegments.forEach(
  function (segment) {
    L.polyline(
      segment,
      {
        color: '#76e4d2',
        weight: 6,
        opacity: 0.95,
        lineCap: 'round',
        lineJoin: 'round'
      }
    ).addTo(
      runTripPreviewLayer
    );
  }
);

updateMapboxRunTripActualRoute();

  initializeRunTripNavigationForActiveLeg();

  if (savedState.navigationState) {
    runTripStandardNavigationStepIndex =
  Math.max(
    0,
    Math.min(
      runTripStandardNavigationSteps.length - 2,
      Number(
        savedState.navigationState.standardStepIndex
      ) || 0
    )
  );
      runTripVoiceStepIndex = Math.max(
      0,
      Math.min(
        runTripStandardNavigationStepIndex,
        Number.isInteger(
          savedState.navigationState.voiceStepIndex
        )
          ? savedState.navigationState.voiceStepIndex
          : runTripStandardNavigationStepIndex
      )
    );
    runTripCurrentNavigationSegmentIndex =
      Math.max(
        0,
        Math.min(
          runTripNavigationRuntimeSegments.length - 1,
          Number(savedState.navigationState.currentSegmentIndex) || 0
        )
      );

    runTripNavigationLastRouteProgressMeters =
      Math.max(
        0,
        Number(savedState.navigationState.lastRouteProgressMeters) || 0
      );

    runTripNavigationLastRouteSegmentIndex =
      Math.max(
        0,
        Number(savedState.navigationState.lastRouteSegmentIndex) || 0
      );

    const restoredNavigationLegIndex =
  Math.max(
    0,
    Number(
      savedState.navigationState.activeLegIndex
    ) || 0
  );

if (
  restoredNavigationLegIndex ===
  runTripNextWaypointIndex
) {
  runTripNavigationHasJoinedRoute =
    Boolean(
      savedState.navigationState.hasJoinedRoute
    );

  if (runTripNavigationHasJoinedRoute) {
    runTripNavigationJoinedAtMs =
      Date.now();
  }
}
  }

  isRunTripConfirmed = true;

  homeScreen.classList.add('hidden');
  runTripPanel.classList.remove('hidden');

  currentAppPage = 'runtrip';

updateBottomNavigationActiveState(
  'runtrip'
);

runTripPanel.classList.add(
  'runtrip-confirmed',
  'runtrip-following'
);

setMapboxRunTripNavigationAppearance(true);

updateRunTripFollowingPlannedRoute();

  runTripConfirmedSummary.classList.add(
    'hidden'
  );

  runTripDashboard.classList.remove(
    'hidden'
  );

  map.getContainer().style.display =
  'none';

const mapboxMainContainer =
  document.getElementById('mapboxMainMap');

if (mapboxMainContainer) {
  mapboxMainContainer.style.display =
    'block';
}

if (freeRunTripMapboxMainMap) {
  requestAnimationFrame(function () {
    freeRunTripMapboxMainMap.resize();
  });
}

  recordsSection.classList.add(
    'hidden'
  );

  recordDetail.classList.add(
    'hidden'
  );

  profileFeedScreen.classList.add(
    'hidden'
  );

  monthlyReportScreen.classList.add(
    'hidden'
  );

  if (appBottomNavigation) {
    appBottomNavigation.classList.add(
      'hidden'
    );
  }

  updateRunTripFollowButton();
  updateRunTripDashboard();
  updateRunTripCreateButton();

  requestAnimationFrame(
    function () {
      map.invalidateSize({
        pan: false
      });

      fitRunTripMapBounds(
        restoredBounds
      );
    }
  );

  restorePendingRunTripMood(
    savedState.pendingMood
  );

  saveActiveRunTripState();

  return true;
}
window.addEventListener(
  'pagehide',
  function () {
    if (isRunTripFollowing) {
      saveActiveRunTripState();
    }
  }
);

document.addEventListener(
  'visibilitychange',
  function () {
    if (
      document.visibilityState ===
        'hidden' &&
      isRunTripFollowing
    ) {
      saveActiveRunTripState();
    }
  }
);
function beginNewRunTripRouteSegment() {
  runTripActiveRouteSegment = [];
  runTripActualRouteLine = null;

  runTripActualRouteSegments.push(
    runTripActiveRouteSegment
  );
}

function appendRunTripRoutePoint(point) {
  if (!runTripActiveRouteSegment) {
    beginNewRunTripRouteSegment();
  }

  runTripActualRouteCoordinates.push(
    point
  );

  runTripActiveRouteSegment.push(
    point
  );

  if (!runTripActualRouteLine) {
    runTripActualRouteLine =
      L.polyline(
        runTripActiveRouteSegment,
        {
          color: '#76e4d2',
          weight: 6,
          opacity: 0.95,
          lineCap: 'round',
          lineJoin: 'round'
        }
      ).addTo(
        runTripPreviewLayer
      );

    runTripActualRouteLines.push(
      runTripActualRouteLine
    );
  } else {
    runTripActualRouteLine.setLatLngs(
      runTripActiveRouteSegment
    );
  }

    updateMapboxRunTripActualRoute();
}


function showActivityCountdown(activityLabel) {
  if (isRunTripCountdownActive) {
    return Promise.resolve(false);
  }

  isRunTripCountdownActive = true;

  return new Promise(function (resolve) {
    const overlay = document.createElement('div');
    overlay.className = 'runtrip-countdown-overlay';
    overlay.setAttribute('role', 'status');
    overlay.setAttribute('aria-live', 'assertive');
    overlay.innerHTML = `
      <div class="runtrip-countdown-card">
        <span>${escapePlaceSearchText(activityLabel)}</span>
        <strong>3</strong>
        <small>출발 준비</small>
      </div>
    `;

    document.body.appendChild(overlay);
    const numberElement = overlay.querySelector('strong');
    const guideElement = overlay.querySelector('small');
    let count = 3;

    const intervalId = setInterval(function () {
      count--;
      if (count > 0) {
        numberElement.textContent = String(count);
        numberElement.classList.remove('is-popping');
        void numberElement.offsetWidth;
        numberElement.classList.add('is-popping');
        return;
      }

      clearInterval(intervalId);
      numberElement.textContent = 'GO';
      guideElement.textContent = '출발!';
      overlay.classList.add('is-start');

      setTimeout(function () {
        overlay.remove();
        isRunTripCountdownActive = false;
        resolve(true);
      }, 650);
    }, 1000);
  });
}

function showRunTripCountdown() {
  return showActivityCountdown('RUNTRIP');
}

function showLegacyRunTripCountdown() {
  if (isRunTripCountdownActive) {
    return Promise.resolve(false);
  }

  isRunTripCountdownActive = true;

  return new Promise(function (resolve) {
    const overlay =
      document.createElement('div');

    overlay.className =
      'runtrip-countdown-overlay';

    overlay.setAttribute(
      'role',
      'status'
    );

    overlay.setAttribute(
      'aria-live',
      'assertive'
    );

    overlay.innerHTML = `
      <div class="runtrip-countdown-card">
        <span>RUNTRIP</span>

        <strong>3</strong>

        <small>출발 준비</small>
      </div>
    `;

    document.body.appendChild(
      overlay
    );

    const numberElement =
      overlay.querySelector('strong');

    const guideElement =
      overlay.querySelector('small');

    let count = 3;

    const intervalId =
      setInterval(function () {
        count--;

        if (count > 0) {
          numberElement.textContent =
            String(count);

          numberElement.classList.remove(
            'is-popping'
          );

          void numberElement.offsetWidth;

          numberElement.classList.add(
            'is-popping'
          );

          return;
        }

        clearInterval(intervalId);

        numberElement.textContent =
          'GO';

        guideElement.textContent =
          '출발!';

        overlay.classList.add(
          'is-start'
        );

        setTimeout(function () {
          overlay.remove();

          isRunTripCountdownActive =
            false;

          resolve(true);
        }, 650);
      }, 1000);
  });
}
function getRunTripArrivalTargetLatLng() {
  const draft = getRunTripDraft();

  return getRunTripPlaceLatLng(
    draft.destination
  );
}

function showRunTripArrivalNotice(options = {}) {
  const draft = getRunTripDraft();

  showRunTripCheckpointNotice({
    type: 'destination',
    name:
      getRunTripPlaceDisplayName(
        draft.destination
      ) || '도착지',
    targetLatLng:
      getRunTripArrivalTargetLatLng(),
    announce: options.announce !== false
  });
}

function checkRunTripArrival(
  latitude,
  longitude,
  accuracy
) {
  if (
    hasRunTripArrivalNotified ||
    isRunTripCompletionInProgress ||
    !isRunTripFollowing ||
    isRunTripPaused ||
    accuracy >
      RUNTRIP_ARRIVAL_MAX_ACCURACY_METERS
  ) {
    return;
  }

  const hasEnoughMovement =
    runTripActualDistanceMeters >=
    RUNTRIP_ARRIVAL_MIN_DISTANCE_METERS;

  const hasEnoughElapsedTime =
    runTripElapsedSeconds >=
    RUNTRIP_ARRIVAL_MIN_ELAPSED_SECONDS;

  if (
    !hasEnoughMovement &&
    !hasEnoughElapsedTime
  ) {
    return;
  }

  const waypointTargets =
    getRunTripWaypointTargets();

  if (
    runTripNextWaypointIndex <
    waypointTargets.length
  ) {
    return;
  }

  const target =
    getRunTripArrivalTargetLatLng();

  if (!target) {
    return;
  }

  const distanceToTarget =
    calculateDistance(
      latitude,
      longitude,
      target[0],
      target[1]
    );

  runTripClosestDestinationDistance =
    Math.min(
      runTripClosestDestinationDistance,
      distanceToTarget
    );

  if (
    distanceToTarget <=
    RUNTRIP_ARRIVAL_DISTANCE_METERS
  ) {
    runTripDestinationArrivalHits++;
  } else {
    /*
      목적지 반경에 잠깐 들어온 좌표 하나만으로 종료하지 않는다.
      다만 25m 이내까지 접근한 뒤 GPS가 조금 벗어난 경우에는
      연속 감지값을 완전히 초기화하지 않아 지나침을 보완한다.
    */
    if (
      runTripClosestDestinationDistance <= 25 &&
      distanceToTarget <= 55
    ) {
      runTripDestinationArrivalHits =
        Math.max(
          1,
          runTripDestinationArrivalHits
        );
    } else {
      runTripDestinationArrivalHits = 0;
    }
  }

  if (
    runTripDestinationArrivalHits <
    RUNTRIP_DESTINATION_REQUIRED_HITS
  ) {
    return;
  }

  console.log('FreeRunTrip ARRIVAL destination', {
    topBanner: runTripTopBannerMode,
    distanceMeters: distanceToTarget,
    accuracy: accuracy,
    arrivalHits: runTripDestinationArrivalHits,
    timestamp: new Date().toISOString()
  });
  hasRunTripArrivalNotified = true;
  runTripRouteVoiceController.suspend('destination-arrival');

/*
  자동 도착 처리는 현재 GPS 콜백의 다음 이벤트에서 실행한다.
  무드 선택 후 저장에 성공하면 도착 사진/기록 확인으로 이어진다.
*/
window.setTimeout(function () {
  if (
    !hasRunTripArrivalNotified ||
    !isRunTripFollowing ||
    !runTripStartTime
  ) {
    return;
  }

  const openedMoodSelection =
    requestRunTripPaceMood({
      arrived: true
    });

  if (!openedMoodSelection) {
    // 화면을 열지 못하면 다음 GPS 샘플에서 다시 시도한다.
    hasRunTripArrivalNotified = false;
    runTripDestinationArrivalHits = 0;

    return;
  }
}, 0);
}

function formatRunTripPlannedDuration(totalMinutes) {
  const safeMinutes = Math.max(
    0,
    Math.round(Number(totalMinutes) || 0)
  );

  const hours = Math.floor(
    safeMinutes / 60
  );

  const minutes =
    safeMinutes % 60;

  if (hours > 0 && minutes > 0) {
    return `${hours}시간 ${minutes}분`;
  }

  if (hours > 0) {
    return `${hours}시간`;
  }

  return `${minutes}분`;
}
function formatRunTripTimer(totalSeconds) {
  const safeSeconds = Math.max(
    0,
    Math.floor(totalSeconds)
  );

  const hours = Math.floor(
    safeSeconds / 3600
  );

  const minutes = Math.floor(
    (safeSeconds % 3600) / 60
  );

  const secondsPart =
    safeSeconds % 60;

  if (hours > 0) {
    return [
      String(hours).padStart(2, '0'),
      String(minutes).padStart(2, '0'),
      String(secondsPart).padStart(2, '0')
    ].join(':');
  }

  return [
    String(minutes).padStart(2, '0'),
    String(secondsPart).padStart(2, '0')
  ].join(':');
}
function calculateCalories(distanceMeters) {
  const distanceKm = Math.max(
    0,
    Number(distanceMeters) || 0
  ) / 1000;

  return Math.round(
    DEFAULT_RUNNER_WEIGHT_KG * distanceKm
  );
}
function updateRunTripElevation(position) {
  const altitudeData = getAltitudeData(position);

  const smoothedAltitude = addAltitudeSample(
    runTripRecentAltitudeSamples,
    altitudeData.altitude,
    altitudeData.altitudeAccuracy
  );

  if (!Number.isFinite(smoothedAltitude)) {
    return null;
  }

  const state = updateElevationAccumulator(
    smoothedAltitude,
    {
      referenceAltitude: runTripElevationReferenceAltitude,
      lastAltitude: runTripLastValidAltitude,
      gain: runTripTotalElevationGain,
      loss: runTripTotalElevationLoss
    }
  );

  runTripElevationReferenceAltitude = state.referenceAltitude;
  runTripLastValidAltitude = state.lastAltitude;
  runTripTotalElevationGain = state.gain;
  runTripTotalElevationLoss = state.loss;
  runTripCurrentSmoothedAltitude = smoothedAltitude;

  return smoothedAltitude;
}

function getRunTripPlannedDistanceMeters() {
  if (!latestRunTripRouteSummary) {
    return 0;
  }

  return (
    Number(
      latestRunTripRouteSummary.distanceKm
    ) || 0
  ) * 1000;
}

function updateRunTripDashboard() {
  const plannedDistanceMeters =
    getRunTripPlannedDistanceMeters();

  runTripDashboardTimer.textContent =
    formatRunTripTimer(
      runTripElapsedSeconds
    );
  runTripDashboardDistance.textContent =
  `${(
    runTripActualDistanceMeters / 1000
  ).toFixed(2)} km`;
  runTripDashboardPlannedDistance.textContent =
    `${(
      plannedDistanceMeters / 1000
    ).toFixed(1)} km`;

  runTripDashboardCalories.textContent =
  `${calculateCalories(
    runTripActualDistanceMeters
  )} kcal`;

runTripDashboardElevationGain.textContent =
  `${Math.round(runTripTotalElevationGain)} m`;

runTripDashboardHeartRate.textContent =
  '-- bpm';

runTripDashboardCadence.textContent =
  '-- spm';

  runTripDashboardAveragePace.textContent =
    formatPaceFromSeconds(
      runTripElapsedSeconds,
      runTripActualDistanceMeters
    );

  runTripDashboardGps.textContent =
    isRunTripPaused
      ? 'GPS 일시정지'
      : runTripLastValidPosition
        ? 'GPS 연결됨'
        : 'GPS 위치 확인 중';

    const runTripFollowLabel = isRunTripPaused
    ? '일시정지 중'
    : '현재 위치로 이동하고 따라가기';

  runTripDashboardFollowState.setAttribute(
    'aria-label',
    runTripFollowLabel
  );

  runTripDashboardFollowState.title =
    runTripFollowLabel;

  runTripDashboardFollowState.setAttribute(
    'aria-pressed',
    String(
      isRunTripMapFollowing &&
      !isRunTripPaused
    )
  );

  runTripDashboardFollowState.disabled =
    isRunTripPaused;

  runTripDashboardFollowState.classList.toggle(
    'is-paused',
    isRunTripPaused
  );

  runTripDashboardFollowState.classList.toggle(
    'is-off',
    !isRunTripPaused &&
    !isRunTripMapFollowing
  );

  pauseRunTripBtn.textContent =
    isRunTripPaused
      ? '다시 시작'
      : '일시정지';
}

function resetRunTripDashboard() {
  hideRunTripNavigationBanners();

  clearInterval(
    runTripTimerInterval
  );

  runTripTimerInterval = null;

  runTripElapsedSeconds = 0;
  runTripActualDistanceMeters = 0;
  runTripTotalElevationGain = 0;
  runTripTotalElevationLoss = 0;
  runTripElevationReferenceAltitude = null;
  runTripLastValidAltitude = null;
  runTripRecentAltitudeSamples = [];
  runTripCurrentSmoothedAltitude = null;

  runTripLastValidPosition = null;
  runTripRecentPositions = [];
  runTripLastGpsTimestamp = null;

  isRunTripPaused = false;
  isRunTripMapFollowing = true;
  runTripFollowZoomLevel = 15.2;
  runTripMapPinchZoomActive = false;

  if (
    runTripMapPinchZoomReleaseTimer !== null
  ) {
    clearTimeout(
      runTripMapPinchZoomReleaseTimer
    );

    runTripMapPinchZoomReleaseTimer =
      null;
  }

  runTripDashboard.classList.add(
    'hidden'
  );

  updateRunTripDashboard();
}

function startRunTripTimer() {
  clearInterval(
    runTripTimerInterval
  );

  runTripTimerInterval =
    setInterval(function () {
      if (
        !isRunTripFollowing ||
        isRunTripPaused
      ) {
        return;
      }

      runTripElapsedSeconds++;

      updateRunTripDashboard();

      if (
       runTripElapsedSeconds % 5 === 0
      ) {
        saveActiveRunTripState();
     }
    }, 1000);
}
function showRunTripEditMode() {
  stopRunTripFollowing({
    restoreRoute: false
  });

  isRunTripConfirmed = false;

  runTripPanel.classList.remove('runtrip-confirmed');

  runTripConfirmedSummary.classList.add('hidden');

  createRunTripBtn.textContent = '확인';

  updateRunTripCreateButton();

  requestAnimationFrame(function () {
  requestAnimationFrame(function () {
    map.invalidateSize({
      pan: false
    });

    renderRunTripMapPreview();
  });
});
}

function showRunTripConfirmedMode() {
  if (!latestRunTripRouteSummary) {
    return;
  }

  const draft = getRunTripDraft();

  confirmedRunTripOrigin.textContent =
  getRunTripPlaceDisplayName(
    draft.origin
  ) || '출발지';

  confirmedRunTripDestination.textContent =
  getRunTripPlaceDisplayName(
    draft.destination
  ) || '도착지';

  if (draft.waypoints.length > 0) {
    confirmedRunTripWaypointRow.classList.remove('hidden');

    confirmedRunTripWaypoints.textContent =
      `경유지 ${draft.waypoints.length}개`;
  } else {
    confirmedRunTripWaypointRow.classList.add('hidden');
  }

  confirmedRunTripDistance.textContent =
    `${latestRunTripRouteSummary.distanceKm.toFixed(1)}km`;

  confirmedRunTripDuration.textContent =
  `약 ${formatRunTripPlannedDuration(
    latestRunTripRouteSummary.durationMinutes
  )}`;

  isRunTripConfirmed = true;

  runTripPanel.classList.add('runtrip-confirmed');

  runTripConfirmedSummary.classList.remove('hidden');

  createRunTripBtn.disabled = false;
  createRunTripBtn.textContent =
  'RUNTRIP 시작';

  requestAnimationFrame(function () {
  requestAnimationFrame(function () {
    map.invalidateSize({
      pan: false
    });

    if (latestRunTripRouteSummary.bounds) {
      fitRunTripMapBounds(
        latestRunTripRouteSummary.bounds
      );
    }
  });
});
}
function openConfirmedRunTripRouteEditor() {
  if (
    !isRunTripConfirmed ||
    isRunTripFollowing
  ) {
    return;
  }

  showRunTripEditMode();
}
document.getElementById(
  'resetRunTripRouteBtn'
).addEventListener('click', function () {
  openConfirmedRunTripRouteEditor();
});
runTripConfirmedRoute.setAttribute(
  'role',
  'button'
);

runTripConfirmedRoute.setAttribute(
  'tabindex',
  '0'
);

runTripConfirmedRoute.setAttribute(
  'aria-label',
  '출발지 경유지 도착지 수정'
);

runTripConfirmedRoute.addEventListener(
  'click',
  function () {
    openConfirmedRunTripRouteEditor();
  }
);

runTripConfirmedRoute.addEventListener(
  'keydown',
  function (event) {
    if (
      event.key !== 'Enter' &&
      event.key !== ' '
    ) {
      return;
    }

    event.preventDefault();

    openConfirmedRunTripRouteEditor();
  }
);
function updateRunTripFollowButton() {
  if (!startRunTripFollowBtn) {
    return;
  }

  startRunTripFollowBtn.textContent =
    isRunTripFollowing
      ? 'RUNTRIP 종료'
      : 'RUNTRIP 시작';

  startRunTripFollowBtn.classList.toggle(
    'is-following',
    isRunTripFollowing
  );
}

function stopRunTripFollowing(options = {}) {
  const shouldRestoreRoute =
    options.restoreRoute !== false;

  cancelFreeRunTripVoiceGuidance();
  resetRunTripNavigationGuidance();
  /*
    RunTrip이 정상적으로 끝나거나 취소되면
    방향 센서 리스너를 완전히 종료하고
    Mapbox bearing을 다시 북쪽 0도로 복원한다.
  */
  stopRunTripHeadingTracking({
    resetHeading: true
  });

  if (
    runTripFollowWatchId !== null &&
    runTripFollowWatchId !== undefined
  ) {
    navigator.geolocation.clearWatch(
      runTripFollowWatchId
    );
  }

  clearInterval(
    runTripTimerInterval
  );

  runTripTimerInterval = null;
  runTripFollowWatchId = null;

  isRunTripFollowing = false;
  isRunTripPaused = false;
  if (appBottomNavigation) {
  appBottomNavigation.classList.remove(
    'hidden'
  );

  updateBottomNavigationActiveState(
    'runtrip'
  );
}

  runTripPanel.classList.remove(
    'runtrip-following'
  );

  setMapboxRunTripNavigationAppearance(false);

  if (
    latestRunTripRouteSummary &&
    Array.isArray(
      latestRunTripRouteSummary.coordinates
    )
  ) {
    updateMapboxRunTripPlannedRoute(
      latestRunTripRouteSummary.coordinates
    );
  }

  if (runTripFollowMarker) {
    map.removeLayer(
      runTripFollowMarker
    );

    runTripFollowMarker = null;
  }
  if (mapboxRunTripFollowMarker) {
  mapboxRunTripFollowMarker.remove();

  mapboxRunTripFollowMarker = null;
}

  resetRunTripDashboard();
  updateRunTripFollowButton();

  if (
    shouldRestoreRoute &&
    latestRunTripRouteSummary?.bounds
  ) {
    requestAnimationFrame(function () {
      fitRunTripMapBounds(
        latestRunTripRouteSummary.bounds
      );
    });
  }
}
function startRunTripLocationWatch() {
  if (
    runTripFollowWatchId !== null &&
    runTripFollowWatchId !== undefined
  ) {
    navigator.geolocation.clearWatch(
      runTripFollowWatchId
    );
  }

  runTripFollowWatchId =
    navigator.geolocation.watchPosition(
      function (position) {
        if (
          !isRunTripFollowing ||
          isRunTripPaused
        ) {
          return;
        }

        const latitude =
          position.coords.latitude;

        const longitude =
          position.coords.longitude;

        const accuracy =
          position.coords.accuracy;

        const gpsTimestamp =
          Number(position.timestamp) ||
          Date.now();

        if (accuracy > MAX_ACCURACY) {
          const altitudeData = getAltitudeData(position);

          addGpsDiagnostic(runTripGpsDiagnosticLog, {
            accepted: false,
            reason: 'low-accuracy',
            latitude: Number(latitude.toFixed(7)),
            longitude: Number(longitude.toFixed(7)),
            accuracy: Number(accuracy.toFixed(1)),
            altitude: altitudeData.altitude,
            altitudeAccuracy: altitudeData.altitudeAccuracy,
            totalDistanceMeters: Number(runTripActualDistanceMeters.toFixed(2))
          });

          runTripDashboardGps.textContent =
            `GPS 정확도 확인 중 · ${Math.round(
              accuracy
            )}m`;

          return;
        }

        const smoothedPosition =
          getWeightedSmoothedRunTripPosition(
            latitude,
            longitude,
            accuracy
          );

        const currentPosition = {
          latitude:
            smoothedPosition.latitude,
          longitude:
            smoothedPosition.longitude,
          timestamp:
            gpsTimestamp,
          accuracy:
            accuracy
        };

        let shouldAcceptPoint = true;

        if (runTripLastValidPosition) {
          const distanceFromLast =
            calculateDistance(
              runTripLastValidPosition.latitude,
              runTripLastValidPosition.longitude,
              currentPosition.latitude,
              currentPosition.longitude
            );

          const minimumAcceptedDistance =
            getMinimumAcceptedDistance(
              accuracy,
              runTripLastValidPosition.accuracy
            );

          if (
            isGpsSampleTooSoon(
              runTripLastValidPosition.timestamp,
              gpsTimestamp
            )
          ) {
            shouldAcceptPoint = false;

            addGpsDiagnostic(runTripGpsDiagnosticLog, {
              accepted: false,
              reason: 'sample-too-soon',
              accuracy: Math.round(accuracy),
              distanceMeters: Number(distanceFromLast.toFixed(2))
            });
          }

          if (
            shouldAcceptPoint &&
            distanceFromLast <
            minimumAcceptedDistance
          ) {
            shouldAcceptPoint = false;

            addGpsDiagnostic(runTripGpsDiagnosticLog, {
              accepted: false,
              reason: 'below-distance-threshold',
              accuracy: Math.round(accuracy),
              previousAccuracy: Math.round(runTripLastValidPosition.accuracy || accuracy),
              distanceMeters: Number(distanceFromLast.toFixed(2)),
              minimumMeters: Number(minimumAcceptedDistance.toFixed(2))
            });
          }

          if (
            shouldAcceptPoint &&
            isImplausibleRunningJump(
              distanceFromLast,
              runTripLastValidPosition.timestamp,
              gpsTimestamp
            )
          ) {
            shouldAcceptPoint = false;

            runTripRecentPositions = [
              {
                latitude: latitude,
                longitude: longitude,
                accuracy:
                  Math.max(1, accuracy)
              }
            ];

            addGpsDiagnostic(runTripGpsDiagnosticLog, {
              accepted: false,
              reason: 'implausible-speed',
              accuracy: Math.round(accuracy),
              distanceMeters: Number(distanceFromLast.toFixed(2))
            });
          }

          if (shouldAcceptPoint) {
            const calibratedDistance =
              getCalibratedGpsDistance(
                distanceFromLast
              );

            const timing = getGpsSampleTiming(
              runTripLastValidPosition.timestamp,
              gpsTimestamp
            );

            const speedMetersPerSecond = getGpsSpeedMetersPerSecond(
              distanceFromLast,
              runTripLastValidPosition.timestamp,
              gpsTimestamp
            );

            runTripActualDistanceMeters +=
              calibratedDistance;

            const smoothedAltitude = updateRunTripElevation(position);
            const altitudeData = getAltitudeData(position);

            addGpsDiagnostic(runTripGpsDiagnosticLog, {
              accepted: true,
              reason: 'distance-added',
              latitude: Number(latitude.toFixed(7)),
              longitude: Number(longitude.toFixed(7)),
              smoothedLatitude: Number(currentPosition.latitude.toFixed(7)),
              smoothedLongitude: Number(currentPosition.longitude.toFixed(7)),
              accuracy: Number(accuracy.toFixed(1)),
              previousAccuracy: Number((runTripLastValidPosition.accuracy || accuracy).toFixed(1)),
              altitude: altitudeData.altitude,
              altitudeAccuracy: altitudeData.altitudeAccuracy,
              smoothedAltitude:
                Number.isFinite(smoothedAltitude)
                  ? Number(smoothedAltitude.toFixed(2))
                  : null,
              elapsedMs: timing.elapsedMs,
              rawDistanceMeters: Number(distanceFromLast.toFixed(2)),
              speedMetersPerSecond:
                Number.isFinite(speedMetersPerSecond)
                  ? Number(speedMetersPerSecond.toFixed(2))
                  : null,
              calibratedDistanceMeters: Number(calibratedDistance.toFixed(2)),
              reflectedDistanceMeters: Number(calibratedDistance.toFixed(2)),
              calibrationFactor: GPS_DISTANCE_CALIBRATION_FACTOR,
              elevationGainMeters: Number(runTripTotalElevationGain.toFixed(2)),
              elevationLossMeters: Number(runTripTotalElevationLoss.toFixed(2)),
              totalDistanceMeters: Number(runTripActualDistanceMeters.toFixed(2))
            });
          }
        }

        /*
          도착 감지는 거리 측정용 GPS 필터와 분리한다.
          경유지/도착지 근처에서 사용자가 속도를 줄이거나 멈추면
          좌표 간 이동거리가 짧아 거리 계산에서는 제외될 수 있다.
          하지만 정확도가 허용 범위 안인 GPS 샘플이라면
          도착 판정에는 계속 사용해 체크포인트를 놓치지 않게 한다.
        */
        updateRunTripCheckpointNoticeDistance(
          currentPosition.latitude,
          currentPosition.longitude
        );

        checkRunTripWaypointArrival(
          currentPosition.latitude,
          currentPosition.longitude,
          accuracy
        );

        checkRunTripArrival(
          currentPosition.latitude,
          currentPosition.longitude,
          accuracy
        );

        updateRunTripNavigationGuidance(
          currentPosition.latitude,
          currentPosition.longitude
        );

        if (
          !runTripLastValidPosition ||
          shouldAcceptPoint
        ) {
          if (!runTripLastValidPosition) {
            const initialAltitude = updateRunTripElevation(position);
            const altitudeData = getAltitudeData(position);

            addGpsDiagnostic(runTripGpsDiagnosticLog, {
              accepted: true,
              reason: 'initial-position',
              latitude: Number(latitude.toFixed(7)),
              longitude: Number(longitude.toFixed(7)),
              smoothedLatitude: Number(currentPosition.latitude.toFixed(7)),
              smoothedLongitude: Number(currentPosition.longitude.toFixed(7)),
              accuracy: Number(accuracy.toFixed(1)),
              altitude: altitudeData.altitude,
              altitudeAccuracy: altitudeData.altitudeAccuracy,
              smoothedAltitude:
                Number.isFinite(initialAltitude)
                  ? Number(initialAltitude.toFixed(2))
                  : null,
              reflectedDistanceMeters: 0,
              totalDistanceMeters: Number(runTripActualDistanceMeters.toFixed(2))
            });
          }

          runTripLastValidPosition =
            currentPosition;

          runTripLastGpsTimestamp =
            gpsTimestamp;

                    const acceptedLatLng = [
            currentPosition.latitude,
            currentPosition.longitude
          ];

          /*
            실제 GPS 기록과 예정 경로 표시는 서로 분리한다.

            GPS 필터를 통과한 위치를 현재 active leg 위에 투영하고,
            앞으로 진행한 경우에만 남은 예정 경로를 다시 표시한다.
          */
          const previousPlannedRouteProjection =
            runTripPlannedRouteProgressProjection;

          const nextPlannedRouteProjection =
            updateRunTripPlannedRouteProgressProjection(
              acceptedLatLng[0],
              acceptedLatLng[1]
            );

          if (
            nextPlannedRouteProjection &&
            nextPlannedRouteProjection !==
              previousPlannedRouteProjection
          ) {
            updateRunTripFollowingPlannedRoute();
          }

          appendRunTripRoutePoint(
            acceptedLatLng
          );


          if (!runTripFollowMarker) {
            runTripFollowMarker =
              L.marker(
                acceptedLatLng,
                {
                  icon:
                    createRunTripFollowMarkerIcon(),

                  zIndexOffset: 1000
                }
              ).addTo(map);
           } else {
  runTripFollowMarker.setLatLng(
    acceptedLatLng
  );
}

updateMapboxRunTripFollowMarker(
  acceptedLatLng
);

if (isRunTripMapFollowing) {
  centerRunTripMapOnPosition(
    acceptedLatLng,
    {
      animate: false
    }
  );

  centerMapboxRunTripMapOnPosition(
    acceptedLatLng,
    {
      animate: false
    }
  );
}
        }

        updateRunTripDashboard();
        saveActiveRunTripState();
      },

      function (error) {
        console.error(
          'RunTrip 위치 추적 오류:',
          error
        );

        runTripDashboardGps.textContent =
          'GPS 연결 실패';

        stopRunTripFollowing();

        alert(
          '현재 위치를 추적하지 못했어요. Safari의 위치 권한을 확인해 주세요.'
        );
      },

      {
        enableHighAccuracy: true,
        timeout: 15000,
        maximumAge: 0
      }
    );
}

async function startRunTripFollowing() {
  if (!latestRunTripRouteSummary) {
    alert(
      '먼저 실제 보행 경로를 확인해 주세요.'
    );

    return;
  }

  if (!navigator.geolocation) {
    alert(
      '이 기기에서는 현재 위치 기능을 사용할 수 없어요.'
    );

    return;
  }
  /*
    iPhone Safari에서는 방향 센서 권한 요청을
    RUNTRIP 시작 버튼의 사용자 터치 흐름 안에서
    실행해야 한다.

    따라서 3초 카운트다운보다 먼저 요청한다.
    권한을 거부해도 RunTrip 자체는 정상 시작하고
    지도만 기존 north-up 상태로 사용한다.
  */
  await requestRunTripHeadingPermission();

  const countdownCompleted =
    await showRunTripCountdown();

    if (!countdownCompleted) {
    return;
  }

  hideRunTripMapPlaceSheet();

  announceRunTripStart();

    /*
    새 RunTrip은 이전 세션의 heading 값을
    절대 이어받지 않는다.
  */
  runTripRawHeadingDegrees =
    null;

  runTripSmoothedHeadingDegrees =
    null;

  runTripLastAppliedHeadingDegrees =
    null;

  runTripLastHeadingUpdateAt =
    0;

  if (freeRunTripMapboxMainMap) {
    freeRunTripMapboxMainMap.setBearing(
      0
    );
  }

  startRunTripHeadingTracking();

  resetRunTripDashboard();

  pendingRunTripMoodContext = null;
  runTripStartTime = new Date();

  runTripActualRouteCoordinates = [];
  runTripActualRouteSegments = [];
  runTripActiveRouteSegment = null;
  runTripActualRouteLine = null;
  runTripActualRouteLines = [];

  clearMapboxRunTripActualRoute();

  hasRunTripArrivalNotified = false;
  isRunTripCompletionInProgress = false;
  isRunTripMapFollowing = true;
  runTripFollowZoomLevel = 15.2;
  runTripRecentPositions = [];
  runTripLastGpsTimestamp = null;
  runTripTotalElevationGain = 0;
  runTripTotalElevationLoss = 0;
  runTripElevationReferenceAltitude = null;
  runTripLastValidAltitude = null;
  runTripRecentAltitudeSamples = [];
  runTripCurrentSmoothedAltitude = null;
  runTripGpsDiagnosticLog = [];
  activeRunTripPhotoIds = [];
  pendingRunTripPhotoContext = null;
  completedRunTripRecordId = null;
  runTripPanel.classList.remove('runtrip-arrived');
  resetRunTripArrivalTracking();
  resetRunTripPlannedRouteProgress();
  beginNewRunTripRouteSegment();

  isRunTripFollowing = true;
  isRunTripPaused = false;

  setRunTripTopBannerMode('navigation');

  if (appBottomNavigation) {
    appBottomNavigation.classList.add(
      'hidden'
    );
  }

  runTripPanel.classList.add(
    'runtrip-following'
  );

  setMapboxRunTripNavigationAppearance(true);

  updateRunTripFollowingPlannedRoute();

  initializeRunTripNavigationForActiveLeg();

  runTripDashboard.classList.remove(
    'hidden'
  );

  updateRunTripFollowButton();
  updateRunTripDashboard();

  startRunTripTimer();
  startRunTripLocationWatch();

  saveActiveRunTripState();
}
async function saveRunTripRecord(options = {}) {
  const { owner, epoch } = frtRecordsState;
  if (!runTripStartTime) {
    return null;
  }

  const requestedEndTime = new Date(
    options.endedAt || Date.now()
  );

  const runTripEndTime =
    Number.isFinite(requestedEndTime.getTime())
      ? requestedEndTime
      : new Date();

  addGpsDiagnostic(runTripGpsDiagnosticLog, {
    accepted: true,
    reason: 'record-save',
    displayedDistance: runTripDashboardDistance.textContent,
    savedDistance: (runTripActualDistanceMeters / 1000).toFixed(2),
    totalDistanceMeters: Number(runTripActualDistanceMeters.toFixed(2)),
    elapsedSeconds: runTripElapsedSeconds
  });

  const draft = getRunTripDraft();

const savedOriginPlace =
  createRunTripPlaceRecord(
    draft.origin
  );

const savedDestinationPlace =
  createRunTripPlaceRecord(
    draft.destination
  );

const savedWaypointPlaces =
  draft.waypoints
    .map(function (waypoint) {
      return createRunTripPlaceRecord(
        waypoint
      );
    })
    .filter(Boolean);

const actualDistanceKm =
  runTripActualDistanceMeters / 1000;

  const plannedDistanceKm =
    latestRunTripRouteSummary
      ? Number(
          latestRunTripRouteSummary.distanceKm
        ) || 0
      : 0;

  const plannedDurationMinutes =
    latestRunTripRouteSummary
      ? Number(
          latestRunTripRouteSummary.durationMinutes
        ) || 0
      : 0;

  const actualRoute =
    runTripActualRouteCoordinates.map(
      function (point) {
        return [
          Number(point[0]),
          Number(point[1])
        ];
      }
    );

  const plannedRoute =
    latestRunTripRouteSummary &&
    Array.isArray(
      latestRunTripRouteSummary.coordinates
    )
      ? latestRunTripRouteSummary.coordinates.map(
          function (point) {
            return [
              Number(point[0]),
              Number(point[1])
            ];
          }
        )
      : [];

  const record = {
    id: Date.now(),

    activityType: 'runtrip',

    date:
      runTripEndTime.toLocaleDateString(),

    startTime:
      runTripStartTime.toLocaleTimeString(
        [],
        {
          hour: '2-digit',
          minute: '2-digit'
        }
      ),

    endTime:
      runTripEndTime.toLocaleTimeString(
        [],
        {
          hour: '2-digit',
          minute: '2-digit'
        }
      ),

    duration:
      formatRunTripTimer(
        runTripElapsedSeconds
      ),

    distance:
      actualDistanceKm.toFixed(2),

    calories:
      calculateCalories(
        runTripActualDistanceMeters
      ),

    elevationGain: Math.round(runTripTotalElevationGain),
    elevationLoss: Math.round(runTripTotalElevationLoss),
    heartRate: null,
    cadence: null,
    gpsAccuracy: null,

pace:
      formatPaceFromSeconds(
        runTripElapsedSeconds,
        runTripActualDistanceMeters
      ),

    emotionalPace:
      getEmotionalPaceLabel(),

    originName:
      getRunTripSavedOriginName(
        draft.origin
      ),

    destinationName:
      getRunTripPlaceDisplayName(
        draft.destination
      ) || '도착지',

    waypointNames:
       draft.waypoints.map(
        function (waypoint) {
          return getRunTripPlaceDisplayName(
        waypoint
      );
    }
  ),

originPlace:
  savedOriginPlace,

destinationPlace:
  savedDestinationPlace,

waypointPlaces:
  savedWaypointPlaces,

    returnToStart:
      draft.returnToStart,

    plannedDistance:
      plannedDistanceKm.toFixed(2),

    plannedDurationMinutes:
      plannedDurationMinutes,

    routeCoordinates:
  actualRoute,

routeSegments:
  runTripActualRouteSegments
    .filter(function (segment) {
      return (
        Array.isArray(segment) &&
        segment.length >= 2
      );
    })
    .map(function (segment) {
      return segment.map(
        function (point) {
          return [
            Number(point[0]),
            Number(point[1])
          ];
        }
      );
    }),

plannedRouteCoordinates:
  plannedRoute,

routeProvider:
  latestRunTripRouteSummary?.provider ||
  'mapbox',

    photoIds:
      activeRunTripPhotoIds.slice(),

    photo: '',

    memo: ''
  };

  record.gpsDiagnostics =
    getGpsDiagnosticsForRecord(
      runTripGpsDiagnosticLog
    );

record.gpsDiagnosticSummary = {
  sampleCount:
    runTripGpsDiagnosticLog.length,

  acceptedCount:
    runTripGpsDiagnosticLog.filter(
      function (entry) {
        return entry.accepted === true;
      }
    ).length,

  rejectedCount:
    runTripGpsDiagnosticLog.filter(
      function (entry) {
        return entry.accepted === false;
      }
    ).length
};

    // STEP 6-5-31-6-7C RunTrip 기록 저장
  const result = await frtSaveRecordChange(
    owner,
    epoch,
    records => [record, ...records]
  );

  if (!result.success) {
    console.error(
      'RunTrip 기록 저장 실패',
      result.error
    );

    return null;
  }

  if (
    !result.current ||
    owner !== frtRecordsState.owner ||
    epoch !== frtRecordsState.epoch
  ) {
    return null;
  }

  runRecords = result.records;

  if (result.compacted) {
    console.warn(
      '저장 공간 확보를 위해 기존 기록 데이터를 정리했어요.'
    );
  }

  try {
    renderRunRecords();
    renderRecordProfileFeed();
    renderMonthlyReport();
  } catch (error) {
    console.error(
      'RunTrip 저장 후 화면 갱신 실패',
      error
    );
  }

  if (record.photoIds.length > 0) {
    updateRunTripPhotoRecordIds(
      record.photoIds,
      record.id
    ).catch(function (error) {
      console.error(
        'RunTrip 사진과 기록 연결 실패:',
        error
      );
    });
  }

  console.log(
    '저장된 RunTrip 기록:',
    record
  );

  return record;
}

function resetRunTripDraftState() {
  selectedRunTripOrigin = null;
  selectedRunTripDestination = null;

  runTripOriginInput.value = '현재 위치';
  runTripDestinationInput.value = '';
  runTripReturnToggle.checked = false;
  isRunTripDestinationAutoSetFromOrigin = false;

  runTripWaypoints
    .querySelectorAll('.runtrip-waypoint-row')
    .forEach(function (row) {
      row.remove();
    });

  runTripWaypointCount = 0;
  refreshRunTripWaypointLabels();

  hidePlaceSearchResults(
    runTripOriginSearchResults
  );

  hidePlaceSearchResults(
    runTripDestinationSearchResults
  );

  runTripSearchRequestId++;
  clearTimeout(runTripSearchTimer);
  runTripSearchResults.innerHTML = '';
  runTripSearchInput.value = '';
  runTripSearchGuide.textContent =
    '장소명 또는 주소를 입력해 검색해 보세요.';
  runTripSearchScreen.classList.add('hidden');
  activeRunTripSearchTarget = null;

  isRunTripConfirmed = false;
  latestRunTripRouteSummary = null;

  runTripPanel.classList.remove(
    'runtrip-confirmed',
    'runtrip-following'
  );

  setMapboxRunTripNavigationAppearance(false);

  runTripConfirmedSummary.classList.add(
    'hidden'
  );

  createRunTripBtn.textContent = '확인';

  clearRunTripVisualState();
  updateRunTripCreateButton();
  updateRunTripWaypointControls();
}

function freezeRunTripAtArrival(savedRecord) {
  runTripRouteVoiceController.suspend('arrived');
  stopRunTripHeadingTracking();

  clearInterval(runTripTimerInterval);
  runTripTimerInterval = null;

  if (
    runTripFollowWatchId !== null &&
    runTripFollowWatchId !== undefined
  ) {
    navigator.geolocation.clearWatch(
      runTripFollowWatchId
    );
  }

  runTripFollowWatchId = null;

  /*
    도착 후에는 지도와 마지막 경로/마커는 그대로 두고
    시간, 거리, GPS 경로 추가만 완전히 멈춘다.
  */
  isRunTripFollowing = false;
  isRunTripPaused = true;
  isRunTripMapFollowing = false;
  runTripActiveRouteSegment = null;
  runTripActualRouteLine = null;

  completedRunTripRecordId =
    savedRecord
      ? Number(savedRecord.id)
      : null;

  runTripPanel.classList.add(
    'runtrip-arrived'
  );

  updateRunTripDashboard();

  runTripDashboardGps.textContent =
    '기록 완료';

    runTripDashboardFollowState.setAttribute(
    'aria-label',
    '도착 완료'
  );

  runTripDashboardFollowState.title = '도착 완료';

  runTripDashboardFollowState.disabled = true;
  runTripDashboardFollowState.classList.add(
    'is-paused'
  );
}

function resetCompletedRunTripAfterArrival() {
  removeRunTripCheckpointNotice();

  runTripPanel.classList.remove(
    'runtrip-arrived'
  );

  stopRunTripFollowing({
    restoreRoute: false
  });

  clearRunTripVisualState();
  runTripRouteRequestId++;
  resetRunTripDraftState();

  runTripStartTime = null;
  runTripActualRouteCoordinates = [];
  runTripActualRouteSegments = [];
  runTripActiveRouteSegment = null;
  runTripActualRouteLine = null;
  runTripActualRouteLines = [];
  hasRunTripArrivalNotified = false;
  isRunTripMapFollowing = true;
  runTripRecentPositions = [];
  runTripLastGpsTimestamp = null;
  activeRunTripPhotoIds = [];
  pendingRunTripPhotoContext = null;
  resetRunTripArrivalTracking();
}

function openCompletedRunTripRecord() {
  const recordId =
    Number(completedRunTripRecordId);

  if (!Number.isFinite(recordId)) {
    return;
  }

  resetCompletedRunTripAfterArrival();

  selectedRecordFilter = 'all';

  recordsFilterTabs.forEach(
    function (tab) {
      const isActive =
        tab.dataset.recordFilter === 'all';

      tab.classList.toggle(
        'active',
        isActive
      );

      tab.setAttribute(
        'aria-selected',
        String(isActive)
      );
    }
  );

  openAppPage('records');

  const savedRecordCard =
    recordsList.querySelector(
      `[data-record-id="${recordId}"]`
    );

  if (savedRecordCard) {
    savedRecordCard.click();
  } else {
    window.scrollTo({
      top: 0,
      behavior: 'auto'
    });
  }

  completedRunTripRecordId = null;
}

function requestRunTripPaceMood(options = {}) {
  if (
    isRunTripCompletionInProgress ||
    !isRunTripFollowing ||
    !runTripStartTime
  ) {
    return false;
  }

  if (pendingRunTripMoodContext) {
    showActivityPaceMoodModal();
    return true;
  }

  pendingRunTripMoodContext = {
    arrived: options.arrived === true,
    endedAt: new Date().toISOString(),
    lastPosition: runTripLastValidPosition
      ? { ...runTripLastValidPosition }
      : null
  };

  // 저장에 성공할 때까지 시간·거리·경로·사진을 유지한다.
  isRunTripPaused = true;

  runTripRouteVoiceController.suspend('ending');
  cancelFreeRunTripVoiceGuidance();
  stopRunTripHeadingTracking();

  clearInterval(runTripTimerInterval);
  runTripTimerInterval = null;

  if (
    runTripFollowWatchId !== null &&
    runTripFollowWatchId !== undefined
  ) {
    navigator.geolocation.clearWatch(
      runTripFollowWatchId
    );
  }

  runTripFollowWatchId = null;
  runTripActiveRouteSegment = null;
  runTripActualRouteLine = null;

  removeRunTripCheckpointNotice();
  hideRunTripNavigationBanners();
  hideRunTripOffRouteBanner();

  setRunTripTopBannerMode('record');
  updateRunTripDashboard();
  saveActiveRunTripState();
  showActivityPaceMoodModal();

  if (pendingRunTripMoodContext.arrived) {
    announceRunTripDestinationThenEnd();
  } else {
    announceRunTripEnd();
  }

  return true;
}
function restorePendingRunTripMood(savedMood) {
  pendingRunTripMoodContext = null;

  if (!savedMood || !savedMood.endedAt) {
    return;
  }

  const endedAt = new Date(savedMood.endedAt);

  if (!Number.isFinite(endedAt.getTime())) {
    return;
  }

  const lastPosition = savedMood.lastPosition;

  const hasLastPosition =
    lastPosition &&
    Number.isFinite(lastPosition.latitude) &&
    Number.isFinite(lastPosition.longitude);

  pendingRunTripMoodContext = {
    arrived: savedMood.arrived === true,
    endedAt: endedAt.toISOString(),
    lastPosition: hasLastPosition
      ? { ...lastPosition }
      : null
  };

  if (hasLastPosition) {
    runTripLastValidPosition = {
      ...lastPosition
    };
  }

  const hasSavedMood = Array.from(
    document.querySelectorAll('.pace-mood-option')
  ).some(function (button) {
    return button.dataset.mood === savedMood.mood;
  });

  if (hasSavedMood) {
    selectedPaceMood = savedMood.mood;
  }

  hasRunTripArrivalNotified =
    pendingRunTripMoodContext.arrived;

  isRunTripPaused = true;
  showActivityPaceMoodModal();
}
// STEP 6-5-31-6-7B RunTrip 중복 저장 방지
let frtRunTripSaveTask = null;

function completeRunTrip(options = {}) {
  if (frtRunTripSaveTask) return frtRunTripSaveTask;

  frtRunTripSaveTask = frtCompleteRunTripOnce(options)
    .finally(() => {
      frtRunTripSaveTask = null;
    });

  return frtRunTripSaveTask;
}

async function frtCompleteRunTripOnce(options = {}) {
  if (
    isRunTripCompletionInProgress ||
    !isRunTripFollowing ||
    !runTripStartTime
  ) {
    return null;
  }

  isRunTripCompletionInProgress = true;
  runTripRouteVoiceController.suspend('ending');

    // STEP 6-5-31-6-7C RunTrip 복구 데이터 보호
  const { owner, epoch } = frtRecordsState;
  const key = frtActiveRunTripStateKey();

  let backup = null;
  let savedRecord = null;

  if (!FRT_USE_RECORD_DB || owner === 'guest') {
    try {
      backup = localStorage.getItem(key);

      if (backup !== null) {
        localStorage.removeItem(key);
      }
    } catch (error) {
      console.warn(
        '복구 데이터 임시 정리 실패',
        error
      );
    }
  }

  try {
    savedRecord = await saveRunTripRecord(options);
  } catch (error) {
    console.error('RunTrip 저장 오류', error);
  }

  const current =
    owner === frtRecordsState.owner &&
    epoch === frtRecordsState.epoch;

  if (!savedRecord || !current) {
    isRunTripCompletionInProgress = false;

    if (!savedRecord && backup !== null) {
      try {
        if (localStorage.getItem(key) === null) {
          localStorage.setItem(key, backup);
        }
      } catch (error) {
        console.error(
          '복구 데이터 복원 실패',
          error
        );
      }
    }

    if (current) {
      alert(
        'RunTrip 기록을 저장하지 못했어요. 다시 저장해 주세요.'
      );
    }

    return null;
  }

  try {
    clearActiveRunTripState();
  } catch (error) {
    console.warn(
      '저장 후 복구 데이터 정리 실패',
      error
    );
  }

  if (options.arrived === true) {
    freezeRunTripAtArrival(
      savedRecord
    );

    isRunTripCompletionInProgress = false;

    return savedRecord;
  }

  removeRunTripCheckpointNotice();

  stopRunTripFollowing({
    restoreRoute: false
  });

  clearRunTripVisualState();
  runTripRouteRequestId++;
  resetRunTripDraftState();

  runTripStartTime = null;
  runTripActualRouteCoordinates = [];
  runTripActualRouteSegments = [];
  runTripActiveRouteSegment = null;
  runTripActualRouteLine = null;
  runTripActualRouteLines = [];
  hasRunTripArrivalNotified = false;
  isRunTripMapFollowing = true;
  runTripRecentPositions = [];
  runTripLastGpsTimestamp = null;
  activeRunTripPhotoIds = [];
  pendingRunTripPhotoContext = null;
  resetRunTripArrivalTracking();

  setTimeout(function () {
    selectedRecordFilter = 'all';

    recordsFilterTabs.forEach(
      function (tab) {
        const isActive =
          tab.dataset.recordFilter === 'all';

        tab.classList.toggle(
          'active',
          isActive
        );

        tab.setAttribute(
          'aria-selected',
          String(isActive)
        );
      }
    );

    openAppPage('records');

    const savedRecordCard =
      recordsList.querySelector(
        `[data-record-id="${savedRecord.id}"]`
      );

    if (savedRecordCard) {
      savedRecordCard.click();
    } else {
      window.scrollTo({
        top: 0,
        behavior: 'auto'
      });
    }

    isRunTripCompletionInProgress =
      false;
  }, 0);

  return savedRecord;
}

function detectPlaceSearchLanguage(query) {
  const text = String(query || '').trim();

  if (!text) {
    return 'en';
  }

  // Korean
  if (/[\uAC00-\uD7AF\u1100-\u11FF]/.test(text)) {
    return 'ko';
  }

  // Japanese Hiragana / Katakana
  if (/[\u3040-\u30FF]/.test(text)) {
    return 'ja';
  }

  // Japanese place names written mainly with Kanji
  if (
    /[\u4E00-\u9FFF]/.test(text) &&
    /(駅|公園|神社|寺|城|橋|通り|丁目|空港|大学|病院|美術館|博物館)/.test(text)
  ) {
    return 'ja';
  }

  // German-specific characters or common place-name words
  if (
    /[äöüßÄÖÜ]/.test(text) ||
    /\b(tor|platz|strasse|straße|bahnhof|hauptbahnhof|schloss|kirche|rathaus|flughafen)\b/i.test(
      text
    )
  ) {
    return 'de';
  }

  // Latin alphabet defaults to English until app-level language selection exists.
  return 'en';
}

function getPlaceSearchUrl(query) {
  const baseUrl =
    window.location.hostname === 'localhost' ||
    window.location.hostname === '127.0.0.1'
      ? 'https://freeruntrip.vercel.app/api/place-search'
      : '/api/place-search';

  const language = detectPlaceSearchLanguage(query);

  return (
    `${baseUrl}?q=${encodeURIComponent(query)}` +
    `&language=${encodeURIComponent(language)}`
  );
}


function getReverseGeocodeUrl(
  latitude,
  longitude
) {
  const baseUrl =
    window.location.hostname === 'localhost' ||
    window.location.hostname === '127.0.0.1'
      ? 'https://freeruntrip.vercel.app/api/place-search'
      : '/api/place-search';

  const documentLanguage = String(
    document.documentElement.lang || 'ko'
  ).toLowerCase().split('-')[0];

  const language =
    ['ko', 'en', 'ja', 'de'].includes(documentLanguage)
      ? documentLanguage
      : 'ko';

  return (
    `${baseUrl}?lat=${encodeURIComponent(latitude)}` +
    `&lng=${encodeURIComponent(longitude)}` +
    `&language=${encodeURIComponent(language)}`
  );
}

async function reverseGeocodeRunTripOrigin(
  latitude,
  longitude
) {
  try {
    const response = await fetch(
      getReverseGeocodeUrl(
        latitude,
        longitude
      )
    );

    const data = await response.json();

    if (
      !response.ok ||
      !data.place
    ) {
      return null;
    }

    return data.place;
  } catch (error) {
    console.error(
      '현재 위치 주소 조회 실패:',
      error
    );

    return null;
  }
}

function getRunTripCurrentLocationAddress(place) {
  if (!place) {
    return '';
  }

  return (
    place.roadAddress ||
    place.lotAddress ||
    place.address ||
    place.primaryText ||
    place.displayName ||
    place.name ||
    ''
  );
}

function createRunTripCurrentLocationPlace(
  place,
  latitude,
  longitude
) {
  const actualAddress =
    getRunTripCurrentLocationAddress(
      place
    );

  if (place && actualAddress) {
    return {
      ...place,

      type: 'current-location',

      isCurrentLocation:
        true,

      displayName:
        actualAddress,

      primaryText:
        actualAddress,

      secondaryText:
        place.buildingName ||
        place.name ||
        place.secondaryText ||
        '',

      latitude:
        Number(latitude),

      longitude:
        Number(longitude)
    };
  }

  return {
    type: 'current-location',
    isCurrentLocation: true,
    name: '현재 위치',
    displayName: '현재 위치',
    primaryText: '현재 위치',
    secondaryText: '',
    address: '',
    roadAddress: '',
    lotAddress: '',
    latitude: Number(latitude),
    longitude: Number(longitude)
  };
}

function getRunTripSavedOriginName(place) {
  if (!place) {
    return '출발지';
  }

  if (
    place.isCurrentLocation === true ||
    place.type === 'current-location'
  ) {
    return (
      getRunTripCurrentLocationAddress(
        place
      ) ||
      getRunTripPlaceDisplayName(
        place
      ) ||
      '현재 위치'
    );
  }

  return (
    getRunTripPlaceDisplayName(
      place
    ) ||
    '출발지'
  );
}

function escapePlaceSearchText(value) {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}
function getRunTripPlaceDisplayName(place) {
  if (!place) return '';

  return (
    getRunTripCafeRepresentative(place)?.name ||
    place.displayName ||
    place.name ||
    place.address ||
    ''
  );
}

function getRunTripPlacePrimaryText(place) {
  if (!place) return '';

  return (
    getRunTripCafeRepresentative(place)?.name ||
    place.primaryText ||
    place.name ||
    place.address ||
    ''
  );
}

function getRunTripPlaceSecondaryText(place) {
  if (!place) {
    return '';
  }

  return (
    place.secondaryText ||
    place.address ||
    ''
  );
}

function getRunTripPlaceEnglishAddress(place) {
  if (!place) {
    return '';
  }

  const englishAddress =
    String(
      place.englishAddress || ''
    ).trim();

  if (!englishAddress) {
    return '';
  }

  const localizedAddress =
    String(
      getRunTripPlaceSecondaryText(
        place
      ) || ''
    ).trim();

  const normalizeForComparison =
    function (value) {
      return String(value || '')
        .normalize('NFKC')
        .toLocaleLowerCase()
        .replace(/\s+/g, ' ')
        .trim();
    };

  if (
    normalizeForComparison(
      englishAddress
    ) ===
    normalizeForComparison(
      localizedAddress
    )
  ) {
    return '';
  }

  return englishAddress;
}

function getRunTripPlaceLanguageLabel(place) {
  const language =
    String(
      place?.language || ''
    )
      .trim()
      .toLowerCase();

  if (language.startsWith('ko')) {
    return '한국어';
  }

  if (language.startsWith('ja')) {
    return '日本語';
  }

  if (language.startsWith('de')) {
    return 'DE';
  }

  if (language.startsWith('en')) {
    return 'EN';
  }

  return '';
}
function hidePlaceSearchResults(resultsElement) {
  resultsElement.innerHTML = '';
  resultsElement.classList.add('hidden');
}
function showPlaceSearchMessage(resultsElement, message) {
  resultsElement.innerHTML = `
    <div class="runtrip-place-search-message">
      ${escapePlaceSearchText(message)}
    </div>
  `;

  resultsElement.classList.remove('hidden');
}

function renderPlaceSearchResults(
  resultsElement,
  places,
  onPlaceSelect
) {
  if (!places || places.length === 0) {
    showPlaceSearchMessage(
      resultsElement,
      '검색 결과가 없어요. 다른 장소명이나 주소를 입력해 주세요.'
    );
    return;
  }

  resultsElement.innerHTML = places
    .map(function (place, index) {
      return `
        <button
          class="runtrip-place-search-item"
          type="button"
          data-place-index="${index}"
        >
          <span class="runtrip-place-search-name">
  ${escapePlaceSearchText(
    getRunTripPlacePrimaryText(place)
  )}
</span>

${
  getRunTripPlaceSecondaryText(place)
    ? `
      <span
        class="runtrip-place-search-address"
        style="display:block;"
      >
        ${
          getRunTripPlaceLanguageLabel(place)
            ? `
              <small
                style="
                  display:inline-block;
                  margin-right:7px;
                  font-size:0.72em;
                  font-weight:700;
                  letter-spacing:0.02em;
                  color:#94A3B8;
                  vertical-align:0.05em;
                "
              >
                ${escapePlaceSearchText(
                  getRunTripPlaceLanguageLabel(place)
                )}
              </small>
            `
            : ''
        }
        ${escapePlaceSearchText(
          getRunTripPlaceSecondaryText(place)
        )}
      </span>
    `
    : ''
}

${
  getRunTripPlaceEnglishAddress(place)
    ? `
      <span
        class="runtrip-place-search-address runtrip-place-search-english-address"
        style="
          display:block;
          margin-top:4px;
          color:#7F8DA3;
          font-size:0.94em;
        "
      >
        <small
          style="
            display:inline-block;
            margin-right:7px;
            font-size:0.72em;
            font-weight:700;
            letter-spacing:0.05em;
            color:#94A3B8;
            vertical-align:0.05em;
          "
        >
          EN
        </small>
        ${escapePlaceSearchText(
          getRunTripPlaceEnglishAddress(place)
        )}
      </span>
    `
    : ''
}
        </button>
      `;
    })
    .join('');

  resultsElement.classList.remove('hidden');

  const placeButtons = resultsElement.querySelectorAll(
    '.runtrip-place-search-item'
  );

  placeButtons.forEach(function (button) {
    button.addEventListener('click', function () {
      const placeIndex = Number(button.dataset.placeIndex);
      const selectedPlace = places[placeIndex];

      if (selectedPlace) {
        pendingRunTripPreviewFocusLatLng =
          getRunTripPlaceLatLng(
            selectedPlace
          );

        onPlaceSelect(selectedPlace);
      }
    });
  });
}

async function searchRunTripPlaces(
  query,
  resultsElement,
  onPlaceSelect
) {
  const trimmedQuery = query.trim();

  if (trimmedQuery.length < 2) {
    hidePlaceSearchResults(resultsElement);
    return;
  }

  showPlaceSearchMessage(resultsElement, '장소를 찾고 있어요…');

  try {
    const response = await fetch(getPlaceSearchUrl(trimmedQuery));
    const data = await response.json();

    if (!response.ok) {
      throw new Error(
        data.error || '장소 검색에 실패했어요.'
      );
    }

    renderPlaceSearchResults(
      resultsElement,
      data.places || [],
      onPlaceSelect
    );
  } catch (error) {
    showPlaceSearchMessage(
      resultsElement,
      error.message || '장소 검색 중 문제가 발생했어요.'
    );
  }
}
function getRunTripConvenienceFromMapClick(
  mapInstance,
  event
) {
  if (
    !mapInstance ||
    !event?.point ||
    !mapInstance.getLayer(RUNTRIP_CONVENIENCE_LAYER) ||
    mapInstance.getZoom() < 15
  ) {
    return null;
  }

  const hits = mapInstance.queryRenderedFeatures(
    event.point,
    {
      layers: [RUNTRIP_CONVENIENCE_LAYER],
    }
  );

  const candidates = hits
    .map(feature => {
      const id = feature.properties?.convenienceId;
      return runTripConveniencePlaces.get(id);
    })
    .filter(Boolean);

  const distance = place => {
    const point = mapInstance.project([
      place.longitude,
      place.latitude,
    ]);

    return Math.hypot(
      point.x - event.point.x,
      point.y - event.point.y
    );
  };

  candidates.sort(
    (a, b) => distance(a) - distance(b)
  );

  const place = candidates[0];

  if (!place) return null;

  return {
    ...place,
    matchedGooglePlaceId: place.id,
    displayName: place.name,
    primaryText: place.name,
    secondaryText: place.address,
    roadAddress: '',
    lotAddress: '',
    brand: '',
    source: 'google-convenience-icon',
    nameSource: 'google-places',
    addressSource: 'google-places',
    isMapPoi: true,
    nearbyPlaces: [],
    nearbyStatus: 'selected',
    mapDetailsState: 'ready',
  };
}
// 점이 건물 경계 안에 있는지 확인한다.
function isRunTripPointInsideBuilding(point, geometry) {
  if (
    !Array.isArray(point) ||
    !Number.isFinite(point[0]) ||
    !Number.isFinite(point[1])
  ) return false;

  function insideRing(ring) {
    if (!Array.isArray(ring) || ring.length < 4) return false;

    const [x, y] = point;
    let inside = false;

    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [xi, yi] = ring[i];
      const [xj, yj] = ring[j];

      if (
        (yi > y) !== (yj > y) &&
        x < ((xj - xi) * (y - yi)) / (yj - yi) + xi
      ) {
        inside = !inside;
      }
    }

    return inside;
  }

  const polygons = geometry?.type === 'Polygon'
    ? [geometry.coordinates]
    : geometry?.type === 'MultiPolygon'
      ? geometry.coordinates
      : [];

  return polygons.some((rings) =>
    insideRing(rings[0]) &&
    !rings.slice(1).some(insideRing)
  );
}

// 建物名を決めず、境界内にある駅だけを選択候補にする。
function getRunTripBuildingStations(mapInstance, event) {
  try {
    const clicked = [event.lngLat?.lng, event.lngLat?.lat];

    const buildings = mapInstance
      .queryRenderedFeatures(event.point)
      .filter((feature) =>
        ['building-2d', 'building-3d'].includes(
          feature.properties?.group
        ) &&
        isRunTripPointInsideBuilding(clicked, feature.geometry)
      );

    // 複数の建物が重なる場合は、所属を推測しない。
    const uniqueBuildings = new Map();

    for (const building of buildings) {
      const key = JSON.stringify(building.geometry);
      uniqueBuildings.set(key, building);
    }

    if (uniqueBuildings.size !== 1) return [];

    const building = [...uniqueBuildings.values()][0];
    const stations = new Map();

    for (const feature of mapInstance.queryRenderedFeatures()) {
      const properties = feature.properties || {};
      const coordinates = feature.geometry?.coordinates;
      const name = cleanRunTripMapPlaceText(properties.name);

      if (
        properties.group !== 'transit' ||
        properties.transit_stop_type !== 'station' ||
        feature.geometry?.type !== 'Point' ||
        !name ||
        !isRunTripPointInsideBuilding(coordinates, building.geometry)
      ) continue;

      const id = String(feature.id ?? '').trim();
      if (!id) continue;

      stations.set(id, {
        id,
        mapboxPlaceId: id,
        name,
        displayName: name,
        primaryText: name,
        address: '',
        secondaryText: '',
        latitude: coordinates[1],
        longitude: coordinates[0],
        category: 'station',
        brand: '',
        source: 'mapbox-map-feature',
        isMapPoi: true,
        nearbyPlaces: [],
        mapDetailsState: 'loading'
      });
    }

    return [...stations.values()];
  } catch (error) {
    console.warn('FreeRunTrip building station lookup failed', error);
    return [];
  }
}
function getRunTripPlaceFromMapClick(
  mapInstance,
  event
) {
  if (!mapInstance || !event?.point) {
    return null;
  }

  const customPlaces = [
  getRunTripConvenienceFromMapClick(mapInstance, event),
  getRunTripBarFromMapClick(mapInstance, event),
].filter(Boolean);

if (customPlaces.length) {
  const distance = place => {
    const point = mapInstance.project([
      place.longitude,
      place.latitude,
    ]);

    return Math.hypot(
      point.x - event.point.x,
      point.y - event.point.y
    );
  };

  customPlaces.sort(
    (a, b) => distance(a) - distance(b)
  );

  return customPlaces[0];
}

  const hitPadding = 18;

  const renderedFeatures =
    mapInstance.queryRenderedFeatures([
      [
        event.point.x - hitPadding,
        event.point.y - hitPadding
      ],
      [
        event.point.x + hitPadding,
        event.point.y + hitPadding
      ]
    ]);

  const selectedFeature =
    renderedFeatures.find(
      function (feature) {
        const properties =
          feature?.properties || {};

        return Boolean(
          properties.name ||
          properties.name_ko ||
          properties.name_en ||
          properties.name_local ||
          properties.name_script ||
          properties.text ||
          properties.label
        );
      }
    );

  if (!selectedFeature) {
  const buildingStations =
      getRunTripBuildingStations(mapInstance, event);

    // 아이콘을 선택하지 않았고 건물 안의 역이 한 곳이면
    // 해당 역의 이름과 좌표를 사용한다.
    if (buildingStations.length === 1) {
      return { ...buildingStations[0] };
    }
  const longitude =
    Number(event.lngLat?.lng);

  const latitude =
    Number(event.lngLat?.lat);

  if (
    !Number.isFinite(longitude) ||
    !Number.isFinite(latitude)
  ) {
    return null;
  }

  return {
    id:
      `coordinate-${longitude}-${latitude}`,

    mapboxPlaceId: '',

    name: '선택한 위치',
    displayName: '선택한 위치',
    primaryText: '선택한 위치',

    secondaryText: '',
    address: '',

    latitude,
    longitude,

    category: '주소',
    brand: '',

    source: 'map-coordinate',
    buildingStations
  };
}

  const properties =
    selectedFeature.properties || {};

  const featureCoordinates =
    selectedFeature?.geometry?.type ===
      'Point' &&
    Array.isArray(
      selectedFeature.geometry.coordinates
    )
      ? selectedFeature.geometry.coordinates
      : null;

  const longitude =
    featureCoordinates &&
    Number.isFinite(
      Number(featureCoordinates[0])
    )
      ? Number(featureCoordinates[0])
      : Number(event.lngLat?.lng);

  const latitude =
    featureCoordinates &&
    Number.isFinite(
      Number(featureCoordinates[1])
    )
      ? Number(featureCoordinates[1])
      : Number(event.lngLat?.lat);

  if (
    !Number.isFinite(longitude) ||
    !Number.isFinite(latitude)
  ) {
    return null;
  }

  const name =
    properties.name ||
    properties.name_ko ||
    properties.name_en ||
    properties.name_local ||
    properties.name_script ||
    properties.text ||
    properties.label ||
    '선택한 장소';

  const category =
    properties.group === 'transit' &&
    properties.transit_stop_type === 'station'
      ? 'station'
      : (
          properties.category ||
          properties.class ||
          properties.type ||
          properties.maki ||
          '장소'
        );

  const address =
    properties.full_address ||
    properties.address ||
    properties.place_name ||
    '';

  const brand =
    properties.brand ||
    properties.brand_name ||
    '';

  const mapboxPlaceId =
    properties.mapbox_id ||
    properties.mapboxId ||
    selectedFeature.id ||
    '';

  return {
    id:
      String(mapboxPlaceId || '').trim() ||
      `map-${longitude}-${latitude}`,

    mapboxPlaceId:
      String(mapboxPlaceId || '').trim(),

    name:
      String(name || '').trim(),

    displayName:
      String(name || '').trim(),

    primaryText:
      String(name || '').trim(),

    secondaryText:
      String(address || '').trim(),

    address:
      String(address || '').trim(),

    latitude,
    longitude,

    category:
      String(category || '장소').trim(),

    brand: Array.isArray(brand)
      ? brand.join(', ')
      : String(brand || '').trim(),

        isMapPoi:
      /poi/i.test(
        String(selectedFeature.sourceLayer || '')
      ) ||
      Boolean(
        properties.maki ||
        properties.poi_category ||
        brand
      ),

    source:
      'mapbox-map-feature'
  };
}
function initializeRunTripSearchMap() {
  if (freeRunTripMapboxSearchMap) {
    freeRunTripMapboxSearchMap.resize();
    return freeRunTripMapboxSearchMap;
  }

  if (
    !runTripSearchMapContainer ||
    typeof mapboxgl === 'undefined'
  ) {
    console.warn(
      'FreeRunTrip 장소 검색 지도를 준비하지 못했습니다.'
    );
    return null;
  }

  mapboxgl.accessToken =
    FREERUNTRIP_MAPBOX_ACCESS_TOKEN;

  let center = [
    126.9780,
    37.5665
  ];

  let zoom = 13;

  if (freeRunTripMapboxMainMap) {
    const mainCenter =
      freeRunTripMapboxMainMap.getCenter();

    center = [
      mainCenter.lng,
      mainCenter.lat
    ];

    zoom =
      freeRunTripMapboxMainMap.getZoom();
  }

  freeRunTripMapboxSearchMap =
    new mapboxgl.Map({
      container: runTripSearchMapContainer,
      style: FREERUNTRIP_MAPBOX_STYLE_URL,
      center: center,
      zoom: zoom,
      pitch: 0,
      bearing: 0
    });

  freeRunTripMapboxSearchMap.on(
  'load',
  function () {
    freeRunTripMapboxSearchMap.resize();

   syncRunTripCafeIcons(freeRunTripMapboxSearchMap);

   // 검색 지도 최초 로딩 시 기존 위치마커 표시
   renderRunTripSearchPreviewMarkers();
   initializeRunTripSearchRouteLayer();

    freeRunTripMapboxSearchMap.on(
  'click',
  function (event) {
    const place =
      getRunTripPlaceFromMapClick(
        freeRunTripMapboxSearchMap,
        event
      );

    if (!place) {
      hideRunTripMapPlaceSheet();
      return;
    }

    showRunTripMapPlaceSheet(place);
    loadRunTripMapPlaceDetails(place);

    console.log(
      'FreeRunTrip MAP PLACE SELECTED',
       place
     );
    }
   );
  }
);

  freeRunTripMapboxSearchMap.on(
    'error',
    function (event) {
      console.error(
        'FreeRunTrip 장소 검색 지도 오류:',
        event.error || event
      );
    }
  );

  return freeRunTripMapboxSearchMap;
}

function closeRunTripSearchScreen() {
  runTripSearchRequestId++;

  // 검색 지도 보행 경로 요청 무효화
  runTripSearchRouteRequestId++;

  clearTimeout(runTripSearchTimer);

  runTripSearchScreen.classList.add('hidden');

  runTripSearchResults.innerHTML = '';
  runTripSearchInput.value = '';
  activeRunTripSearchTarget = null;
  hideRunTripMapPlaceSheet();

  map.getContainer().style.display =
  'none';

const mapboxMainContainer =
  document.getElementById('mapboxMainMap');

if (mapboxMainContainer) {
  mapboxMainContainer.style.display =
    'block';
}

if (freeRunTripMapboxMainMap) {
  requestAnimationFrame(function () {
    freeRunTripMapboxMainMap.resize();

    requestAnimationFrame(function () {
      restoreRunTripPreviewCameraAfterSearch();
    });
  });
}

  setTimeout(function () {
    map.invalidateSize();
  }, 100);
}

function openRunTripSearchScreen(searchTarget) {
  activeRunTripSearchTarget = searchTarget;

  runTripSearchTitle.textContent = searchTarget.title;

const isDefaultCurrentLocation =
  searchTarget.inputElement === runTripOriginInput &&
  !selectedRunTripOrigin &&
  searchTarget.inputElement.value === '현재 위치';

runTripSearchInput.value = isDefaultCurrentLocation
  ? ''
  : searchTarget.inputElement.value || '';

  runTripSearchGuide.textContent =
    '장소명 또는 주소를 입력해 검색해 보세요.';

  runTripSearchResults.innerHTML = '';

  map.getContainer().style.display = 'none';
  runTripSearchScreen.classList.remove('hidden');

  const mapboxMainContainer =
  document.getElementById('mapboxMainMap');

  if (mapboxMainContainer) {
    mapboxMainContainer.style.display =
     'none';
  }

  
  requestAnimationFrame(function () {
    const searchMap =
      initializeRunTripSearchMap();

    if (!searchMap) {
      return;
    }

    requestAnimationFrame(function () {
      searchMap.resize();

      // 기존 위치마커 표시
      renderRunTripSearchPreviewMarkers();

      // 현재 설정된 장소들의 보행 경로 표시
      if (searchMap.isStyleLoaded()) {
        renderRunTripSearchRoute();
      } else {
        searchMap.once('load', function () {
          if (
            !runTripSearchScreen.classList.contains('hidden')
          ) {
            renderRunTripSearchRoute();
          }
        });
      }
    });
  });

} // openRunTripSearchScreen 함수 종료


function getRunTripCafeAddressKey(place) {

  if (
    !place ||
    place.isCurrentLocation === true ||
    !Number.isFinite(place.latitude) ||
    !Number.isFinite(place.longitude) ||
    Math.abs(place.latitude) > 90 ||
    Math.abs(place.longitude) > 180
  ) {
    return '';
  }

  const address = typeof place.address === 'string'
    ? place.address.normalize('NFC').replace(/\s+/g, ' ').trim()
    : '';

  const countryCode = typeof place.countryCode === 'string'
    ? place.countryCode.trim().toUpperCase()
    : '';

  const types = Array.isArray(place.types) ? place.types : [];
  const areaTypes = new Set([
    'country', 'locality', 'postal_town', 'neighborhood',
    'route', 'intersection', 'postal_code', 'plus_code'
  ]);

  // 도시·도로 전체를 특정 카페의 주소로 취급하지 않는다.
  const isArea = [...types, place.resultType].some(function (type) {
    return typeof type === 'string' && (
      areaTypes.has(type) ||
      /^(administrative_area_level_|sublocality)/.test(type)
    );
  });

  if (!address || !/^[A-Z]{2}$/.test(countryCode) || isArea) {
    return '';
  }

  // 층·호수·지번·하이픈을 지우거나 다른 주소로 변환하지 않는다.
  return JSON.stringify([countryCode, address]);
}

function applyRunTripCafeRepresentativeNames(places) {
  if (!Array.isArray(places)) return [];

  // 재적용할 때 이전 대표 이름을 새 응답의 근거로 사용하지 않는다.
  const sourcePlaces = places.map(function (place) {
    if (!place?.runTripCafeRepresentative) return place;

    const original = { ...place };
    delete original.runTripCafeRepresentative;
    return original;
  });

  const cafesByAddress = new Map();

  sourcePlaces.forEach(function (place) {
    const addressKey = getRunTripCafeAddressKey(place);
    const types = Array.isArray(place?.types) ? place.types : [];

    if (
      !addressKey ||
      !(types.includes('cafe') || types.includes('coffee_shop'))
    ) {
      return;
    }

    const placeId = [place.googlePlaceId, place.id]
      .find(function (value) {
        return typeof value === 'string' && value.trim();
      });

    const name = [place.primaryText, place.displayName, place.name]
      .find(function (value) {
        return typeof value === 'string' && value.trim();
      });

    if (!placeId || !name) return;

    const cleanedName = cleanRunTripMapPlaceText(name);
    const normalizedAddress = place.address
      .normalize('NFC').replace(/\s+/g, ' ').trim();

    // 상호명 없이 주소만 반환된 카페는 대표 이름으로 사용하지 않는다.
    if (!cleanedName || cleanedName.normalize('NFC') === normalizedAddress) {
      return;
    }

    if (!cafesByAddress.has(addressKey)) {
      cafesByAddress.set(addressKey, new Map());
    }

    cafesByAddress.get(addressKey).set(placeId.trim(), {
      placeId: placeId.trim(),
      name: cleanedName,
      category: cleanRunTripMapPlaceText(place.category) || 'cafe',
      addressKey
    });
  });

  // 순서·개수와 원본 장소의 이름·주소·좌표·ID는 그대로 둔다.
  return sourcePlaces.map(function (place) {
    const addressKey = getRunTripCafeAddressKey(place);
    const cafes = cafesByAddress.get(addressKey);
    const types = Array.isArray(place?.types) ? place.types : [];

    // 원래 카페인 결과는 본인의 이름을 유지한다.
    if (
      !cafes ||
      cafes.size !== 1 ||
      types.includes('cafe') ||
      types.includes('coffee_shop')
    ) {
      return place;
    }

    // 카페 ID는 원래 장소 ID를 덮어쓰지 않고 별도로 보관한다.
    return {
      ...place,
      runTripCafeRepresentative: {
        ...cafes.values().next().value
      }
    };
  });
}

function getRunTripCafeRepresentative(place) {
  const representative = place?.runTripCafeRepresentative;
  if (!representative?.name) return null;

  // 지도 조회는 기존 서버의 주소 ID 일치 판정을 사용한다.
  if (representative.matchMethod === 'reverse-address-id') {
    const addressId = cleanRunTripMapPlaceText(
      place.googlePlaceId || place.id
    );

    if (
      place.mapDetailsState !== 'ready' ||
      place.isCurrentLocation === true ||
      !representative.placeId ||
      !representative.addressId ||
      representative.addressId !== addressId ||
      !cleanRunTripMapPlaceText(place.address) ||
      representative.address !== place.address ||
      !Number.isFinite(place.latitude) ||
      !Number.isFinite(place.longitude) ||
      Math.abs(place.latitude) > 90 ||
      Math.abs(place.longitude) > 180 ||
      representative.latitude !== place.latitude ||
      representative.longitude !== place.longitude
    ) {
      return null;
    }

    return representative;
  }

  // 직접 입력 검색의 기존 국가 코드·전체 주소 비교는 유지한다.
  const addressKey = getRunTripCafeAddressKey(place);
  if (!addressKey || representative.addressKey !== addressKey) {
    return null;
  }

  return representative;
}
async function searchPlacesOnRunTripSearchScreen() {
  const query = runTripSearchInput.value.trim();
  const requestId = ++runTripSearchRequestId;

  if (query.length < 2) {
    runTripSearchResults.innerHTML = '';

    runTripSearchGuide.textContent =
      '두 글자 이상 입력하면 장소를 검색할 수 있어요.';

    return;
  }

  runTripSearchGuide.textContent =
    '장소를 찾고 있어요…';

  runTripSearchResults.innerHTML = '';

  try {
    const response = await fetch(getPlaceSearchUrl(query));
    const data = await response.json();

    if (
      requestId !== runTripSearchRequestId ||
      runTripSearchScreen.classList.contains('hidden')
    ) {
      return;
    }

    if (!response.ok) {
      throw new Error(
        data.error || '장소 검색에 실패했어요.'
      );
    }

    const places = applyRunTripCafeRepresentativeNames(
      data.places || []
    );
    if (places.length === 0) {
      runTripSearchGuide.textContent =
        '검색 결과가 없어요. 다른 장소명이나 주소를 입력해 주세요.';

      return;
    }

    runTripSearchGuide.textContent =
      `${places.length}개의 장소를 찾았어요.`;

    renderPlaceSearchResults(
      runTripSearchResults,
      places,
      function (place) {
        if (!activeRunTripSearchTarget) {
          return;
        }

        activeRunTripSearchTarget.onPlaceSelect(place);

        runTripSearchInput.blur();
        closeRunTripSearchScreen();
      }
    );
  } catch (error) {
    if (requestId !== runTripSearchRequestId) {
      return;
    }

    runTripSearchGuide.textContent =
      error.message || '장소 검색 중 문제가 발생했어요.';
  }
}

runTripSearchInput.addEventListener('input', function () {
  clearTimeout(runTripSearchTimer);

  runTripSearchTimer = setTimeout(function () {
    searchPlacesOnRunTripSearchScreen();
  }, 350);
});

clearRunTripSearchBtn.addEventListener('click', function () {
  runTripSearchInput.value = '';
  runTripSearchResults.innerHTML = '';

  runTripSearchGuide.textContent =
    '장소명 또는 주소를 입력해 검색해 보세요.';

  runTripSearchInput.focus();
});

closeRunTripSearchBtn.addEventListener('click', function () {
  runTripSearchInput.blur();
  closeRunTripSearchScreen();
});
function connectRunTripPlaceSearch(
  inputElement,
  resultsElement,
  onTyping,
  onPlaceSelect
) {
  inputElement.readOnly = true;

  inputElement.addEventListener('click', function () {
    const inputWrap = inputElement.closest('.runtrip-input-wrap');
    const labelElement = inputWrap
      ? inputWrap.querySelector('label')
      : null;

    const labelText = labelElement
      ? labelElement.textContent.trim()
      : '장소';

    inputElement.blur();

    openRunTripSearchScreen({
      title: `${labelText} 검색`,
      inputElement: inputElement,
      onPlaceSelect: onPlaceSelect
    });
  });

  inputElement.addEventListener('focus', function () {
    inputElement.blur();
  });

  hidePlaceSearchResults(resultsElement);
}

connectRunTripPlaceSearch(
  runTripOriginInput,
  runTripOriginSearchResults,
  function () {
    selectedRunTripOrigin = null;
    updateRunTripCreateButton();
    renderRunTripMapPreview();
  },
  function (place) {
  const displayName =
    getRunTripPlaceDisplayName(place);

  selectedRunTripOrigin = place;

  runTripOriginInput.value =
    displayName;

  if (runTripReturnToggle.checked) {
    syncRunTripReturnDestination();
  }

  hidePlaceSearchResults(
    runTripOriginSearchResults
  );

  updateRunTripCreateButton();
  renderRunTripMapPreview();

  runTripStatus.textContent =
    `${displayName}을(를) 출발지로 선택했어요.`;
}
);

connectRunTripPlaceSearch(
  runTripDestinationInput,
  runTripDestinationSearchResults,
  function () {
    selectedRunTripDestination = null;
    updateRunTripCreateButton();
    renderRunTripMapPreview();
  },
  function (place) {
  const displayName =
    getRunTripPlaceDisplayName(place);

  selectedRunTripDestination = place;
  isRunTripDestinationAutoSetFromOrigin = false;

  if (runTripReturnToggle.checked) {
    runTripReturnToggle.checked = false;
  }

  runTripDestinationInput.value =
    displayName;

  hidePlaceSearchResults(
    runTripDestinationSearchResults
  );

  updateRunTripCreateButton();
  renderRunTripMapPreview();

  runTripStatus.textContent =
    `${displayName}을(를) 도착지로 선택했어요.`;
}
);
const MAX_RUNTRIP_WAYPOINTS = 3;
let runTripWaypointCount = 0;
function updateRunTripCreateButton() {
  const hasOrigin = Boolean(
    getRunTripPlaceLatLng(selectedRunTripOrigin)
  );

  const hasDestination = Boolean(
    getRunTripPlaceLatLng(selectedRunTripDestination)
  );

  const waypointInputs = runTripWaypoints.querySelectorAll(
    '.runtrip-waypoint-input'
  );

  const hasInvalidWaypoint = Array.from(waypointInputs).some(
    function (input) {
      return input.value.trim().length > 0 && !input.runTripPlace;
    }
  );

  createRunTripBtn.disabled =
    isGettingRunTripCurrentLocation ||
    !hasOrigin ||
    !hasDestination ||
    hasInvalidWaypoint;

  if (isGettingRunTripCurrentLocation) {
    runTripStatus.textContent =
      '현재 위치를 확인하고 있어요…';
    return;
  }

  if (!hasOrigin) {
    runTripStatus.textContent =
      '출발지 검색 결과를 선택하거나 현재 위치를 사용해 주세요.';
    return;
  }

  if (!hasDestination) {
    runTripStatus.textContent =
      '도착지를 검색한 뒤 목록에서 선택해 주세요.';
    return;
  }

  if (hasInvalidWaypoint) {
    runTripStatus.textContent =
      '경유지를 검색한 뒤 목록에서 선택해 주세요.';
  }
}

function updateRunTripWaypointControls() {
  addWaypointBtn.disabled =
    runTripWaypointCount >= MAX_RUNTRIP_WAYPOINTS;
}

function refreshRunTripWaypointLabels() {
  const rows = runTripWaypoints.querySelectorAll(
    '.runtrip-waypoint-row'
  );

  rows.forEach(function (row, index) {
    const number = index + 1;

    const point = row.querySelector('.waypoint-point');
    const label = row.querySelector('.waypoint-label');

    if (point) {
      point.textContent = number;
    }

    if (label) {
      label.textContent = `경유지 ${number}`;
    }
  });

  runTripWaypointCount = rows.length;
  updateRunTripWaypointControls();
}
function getRunTripOrderedPlaceSlots() {
  const waypointInputs = Array.from(
    runTripWaypoints.querySelectorAll(
      '.runtrip-waypoint-input'
    )
  );

  const slots = [
    {
      inputElement: runTripOriginInput,

      getPlace: function () {
        return selectedRunTripOrigin;
      },

      setPlace: function (place) {
        selectedRunTripOrigin = place;
        runTripOriginInput.value = place
          ? getRunTripPlaceDisplayName(place)
          : '';
      }
    }
  ];

  waypointInputs.forEach(function (input) {
    slots.push({
      inputElement: input,

      getPlace: function () {
        return input.runTripPlace;
      },

      setPlace: function (place) {
        input.runTripPlace = place;
        input.value = place
          ? getRunTripPlaceDisplayName(place)
          : '';
      }
    });
  });

  slots.push({
    inputElement: runTripDestinationInput,

    getPlace: function () {
      return selectedRunTripDestination;
    },

    setPlace: function (place) {
      selectedRunTripDestination = place;
      runTripDestinationInput.value = place
        ? getRunTripPlaceDisplayName(place)
        : '';
    }
  });

  return slots;
}

function swapRunTripPlaceSlots(firstIndex, secondIndex) {
  const slots = getRunTripOrderedPlaceSlots();

  const firstSlot = slots[firstIndex];
  const secondSlot = slots[secondIndex];

  if (!firstSlot || !secondSlot) {
    return;
  }

  const firstPlace = firstSlot.getPlace();
  const secondPlace = secondSlot.getPlace();

  firstSlot.setPlace(secondPlace);
  secondSlot.setPlace(firstPlace);

  if (runTripReturnToggle.checked) {
    syncRunTripReturnDestination();
  }

  refreshRunTripWaypointLabels();
  updateRunTripCreateButton();
  renderRunTripMapPreview();

  runTripStatus.textContent =
    '장소 순서를 변경하고 실제 보행 경로를 다시 계산했어요.';
}

function handleRunTripRouteOrderChange(inputElement) {
  const slots = getRunTripOrderedPlaceSlots();

  const currentIndex = slots.findIndex(function (slot) {
    return slot.inputElement === inputElement;
  });

  if (currentIndex === -1 || slots.length < 2) {
    return;
  }

  const targetIndex =
    currentIndex === slots.length - 1
      ? currentIndex - 1
      : currentIndex + 1;

  swapRunTripPlaceSlots(
    currentIndex,
    targetIndex
  );
}

function connectRunTripRouteOrderButton(
  rowElement,
  inputElement
) {
  if (!rowElement || !inputElement) {
    return;
  }

  const handle = rowElement.querySelector(
    '.runtrip-route-handle'
  );

  if (!handle || handle.dataset.orderConnected === 'true') {
    return;
  }

  handle.dataset.orderConnected = 'true';
  handle.setAttribute('role', 'button');
  handle.setAttribute('tabindex', '0');
  handle.setAttribute(
    'aria-label',
    '다음 장소와 순서 바꾸기'
  );

  handle.addEventListener('click', function (event) {
    event.preventDefault();
    event.stopPropagation();

    handleRunTripRouteOrderChange(inputElement);
  });

  handle.addEventListener('keydown', function (event) {
    if (
      event.key !== 'Enter' &&
      event.key !== ' '
    ) {
      return;
    }

    event.preventDefault();

    handleRunTripRouteOrderChange(inputElement);
  });
}

function connectExistingRunTripRouteOrderButtons() {
  connectRunTripRouteOrderButton(
    runTripOriginInput.closest('.runtrip-route-row'),
    runTripOriginInput
  );

  const waypointInputs = runTripWaypoints.querySelectorAll(
    '.runtrip-waypoint-input'
  );

  waypointInputs.forEach(function (input) {
    connectRunTripRouteOrderButton(
      input.closest('.runtrip-route-row'),
      input
    );
  });

  connectRunTripRouteOrderButton(
    runTripDestinationInput.closest('.runtrip-route-row'),
    runTripDestinationInput
  );
}
function addRunTripWaypoint(
  recoveredPlace = null,
  shouldOpenSearch = true
) {
  if (
    runTripWaypointCount >=
    MAX_RUNTRIP_WAYPOINTS
  ) {
    return;
  }

  const waypointRow = document.createElement('div');

  waypointRow.className =
    'runtrip-route-row runtrip-waypoint-row';

  waypointRow.innerHTML = `
    <div class="runtrip-route-handle">↕</div>

    <div class="runtrip-point waypoint-point">
      ${runTripWaypointCount + 1}
    </div>

    <div class="runtrip-input-wrap">
      <label class="waypoint-label">
        경유지 ${runTripWaypointCount + 1}
      </label>

      <input
        class="runtrip-waypoint-input"
        type="text"
        autocomplete="off"
        placeholder="들르고 싶은 장소를 입력하세요"
      />

      <div class="runtrip-place-search-results hidden"></div>
    </div>

    <button
      class="runtrip-remove-waypoint-btn"
      type="button"
      aria-label="경유지 삭제"
    >
      −
    </button>
  `;

  const waypointInput = waypointRow.querySelector(
    '.runtrip-waypoint-input'
  );

  const waypointSearchResults = waypointRow.querySelector(
    '.runtrip-place-search-results'
  );

  waypointInput.runTripPlace = null;

  connectRunTripPlaceSearch(
    waypointInput,
    waypointSearchResults,
   function () {
  waypointInput.runTripPlace = null;
  updateRunTripCreateButton();
  renderRunTripMapPreview();
},
    function (place) {
  const displayName =
    getRunTripPlaceDisplayName(place);

  waypointInput.runTripPlace = place;

  waypointInput.value =
    displayName;

  hidePlaceSearchResults(
    waypointSearchResults
  );

  updateRunTripCreateButton();
  renderRunTripMapPreview();

  runTripStatus.textContent =
    `${displayName}을(를) 경유지로 선택했어요.`;
}
  );

  const removeBtn = waypointRow.querySelector(
    '.runtrip-remove-waypoint-btn'
  );

 removeBtn.addEventListener('click', function () {
  waypointRow.remove();
  refreshRunTripWaypointLabels();
  updateRunTripCreateButton();
  renderRunTripMapPreview();
});

  runTripWaypoints.appendChild(waypointRow);

  connectRunTripRouteOrderButton(
  waypointRow,
  waypointInput
);

if (recoveredPlace) {
  waypointInput.runTripPlace =
    recoveredPlace;

  waypointInput.value =
    getRunTripPlaceDisplayName(
      recoveredPlace
    );
}

refreshRunTripWaypointLabels();
updateRunTripCreateButton();

if (shouldOpenSearch) {
  waypointInput.click();
}
}
function getRunTripDraft() {
  const waypointInputs = runTripWaypoints.querySelectorAll(
    '.runtrip-waypoint-input'
  );

  const waypoints = Array.from(waypointInputs)
    .map(function (input) {
      return input.runTripPlace;
    })
    .filter(Boolean);

  return {
    origin: selectedRunTripOrigin,
    destination: selectedRunTripDestination,
    waypoints: waypoints,
    returnToStart: runTripReturnToggle.checked
  };
}
function getRunTripPlaceLatLng(place) {
  return window.FreeRunTripDestination.getNavigationLatLng(place);
}
function isSameRunTripLatLng(
  firstLatLng,
  secondLatLng
) {
  if (
    !Array.isArray(firstLatLng) ||
    firstLatLng.length < 2 ||
    !Array.isArray(secondLatLng) ||
    secondLatLng.length < 2
  ) {
    return false;
  }

  const latitudeDifference =
    Math.abs(
      Number(firstLatLng[0]) -
      Number(secondLatLng[0])
    );

  const longitudeDifference =
    Math.abs(
      Number(firstLatLng[1]) -
      Number(secondLatLng[1])
    );

  return (
    Number.isFinite(latitudeDifference) &&
    Number.isFinite(longitudeDifference) &&
    latitudeDifference < 0.0000001 &&
    longitudeDifference < 0.0000001
  );
}

function syncRunTripReturnDestination() {
  if (!runTripReturnToggle.checked) {
    if (isRunTripDestinationAutoSetFromOrigin) {
      selectedRunTripDestination = null;
      runTripDestinationInput.value = '';
      isRunTripDestinationAutoSetFromOrigin = false;
    }

    updateRunTripCreateButton();
    return;
  }

  if (!selectedRunTripOrigin) {
    selectedRunTripDestination = null;
    runTripDestinationInput.value = '';
    isRunTripDestinationAutoSetFromOrigin = false;

    updateRunTripCreateButton();
    return;
  }

  selectedRunTripDestination =
    selectedRunTripOrigin;

  runTripDestinationInput.value =
    getRunTripPlaceDisplayName(
      selectedRunTripOrigin
    );

  isRunTripDestinationAutoSetFromOrigin = true;

  updateRunTripCreateButton();
}

function createRunTripPlaceRecord(place) {
  if (!place) {
    return null;
  }

  const latLng =
    window.FreeRunTripDestination.getPlaceLatLng(place);

  if (!latLng) {
    return null;
  }

  return {
    displayName:
      getRunTripPlaceDisplayName(place),

    primaryText:
      getRunTripPlacePrimaryText(place),

    secondaryText:
      getRunTripPlaceSecondaryText(place),

    englishAddress:
      String(
        place.englishAddress || ''
      ).trim(),

    englishDisplayName:
      String(
        place.englishDisplayName || ''
      ).trim(),

    name:
      place.name || '',

    address:
      place.address || '',

    roadAddress:
      place.roadAddress || '',

    lotAddress:
      place.lotAddress || '',

    buildingName:
      place.buildingName || '',

    resultType:
      place.resultType || '',

    source:
      place.source || '',

    googlePlaceId:
       String(place.googlePlaceId || '').trim(),

    matchedGooglePlaceId:
       String(place.matchedGooglePlaceId || '').trim(),

    isCurrentLocation:
      place.isCurrentLocation === true ||
      place.type === 'current-location',

    latitude:
      Number(latLng[0]),

    longitude:
      Number(latLng[1]),

    navigationPoint:
      window.FreeRunTripDestination.copyNavigationPoint(place)
  };
}
function createRunTripPreviewMarkerIcon(
  label,
  type,
  horizontalOffset = 0
) {
  return L.divIcon({
    className: `runtrip-preview-marker ${type}`,
    html: `
      <div class="runtrip-preview-marker-body">
        <span>${escapePlaceSearchText(label)}</span>
      </div>
      <div class="runtrip-preview-marker-tip"></div>
    `,
    iconSize: [42, 50],
    iconAnchor: [
      21 - Number(horizontalOffset || 0),
      48
    ]
  });
}
function createMapboxRunTripPreviewMarker(
  label,
  type,
  latLng,
  horizontalOffset = 0
) {
  if (
    !freeRunTripMapboxMainMap ||
    !Array.isArray(latLng) ||
    latLng.length < 2
  ) {
    return null;
  }

  const latitude =
    Number(latLng[0]);

  const longitude =
    Number(latLng[1]);

  if (
    !Number.isFinite(latitude) ||
    !Number.isFinite(longitude)
  ) {
    return null;
  }

  const markerElement =
    document.createElement('div');

  markerElement.className =
    `runtrip-preview-marker ${type}`;

  markerElement.innerHTML = `
    <div class="runtrip-preview-marker-body">
      <span>
        ${escapePlaceSearchText(label)}
      </span>
    </div>

    <div
      class="runtrip-preview-marker-tip"
    ></div>
  `;

  const marker =
    new mapboxgl.Marker({
      element: markerElement,
      anchor: 'bottom',
      offset: [
        Number(horizontalOffset || 0),
        0
      ]
    })
      .setLngLat([
        longitude,
        latitude
      ])
      .addTo(
        freeRunTripMapboxMainMap
      );

  mapboxRunTripPreviewMarkers.push(
    marker
  );

  return marker;
}


function clearRunTripSearchPreviewMarkers() {
  mapboxRunTripSearchPreviewMarkers.forEach(
    function (marker) {
      marker.remove();
    }
  );

  mapboxRunTripSearchPreviewMarkers = [];
}

// 검색 지도에도 확정된 출발지·경유지·도착지를 표시
function renderRunTripSearchPreviewMarkers() {
  if (!freeRunTripMapboxSearchMap) {
    return;
  }

  // 기존 검색 지도 마커를 정리해 중복 표시 방지
  clearRunTripSearchPreviewMarkers();

  const draft = getRunTripDraft();

  const originLatLng =
    getRunTripPlaceLatLng(draft.origin);

  const destinationLatLng =
    getRunTripPlaceLatLng(draft.destination);

  const isReturnToStartRoute =
    draft.returnToStart === true &&
    isSameRunTripLatLng(
      originLatLng,
      destinationLatLng
    );

  function addSearchMarker(
    label,
    type,
    latLng,
    horizontalOffset = 0
  ) {
    if (
      !Array.isArray(latLng) ||
      latLng.length < 2
    ) {
      return;
    }

    const latitude = Number(latLng[0]);
    const longitude = Number(latLng[1]);

    if (
      !Number.isFinite(latitude) ||
      !Number.isFinite(longitude)
    ) {
      return;
    }

    const markerElement =
      document.createElement('div');

    markerElement.className =
      `runtrip-preview-marker ${type}`;

    markerElement.innerHTML = `
      <div class="runtrip-preview-marker-body">
        <span>${escapePlaceSearchText(label)}</span>
      </div>
      <div class="runtrip-preview-marker-tip"></div>
    `;

    // Mapbox의 위치 transform과 CSS 등장 애니메이션 충돌 방지
    markerElement.style.animation = 'none';

    // 기존 지도 터치 및 장소 선택 동작 유지
    markerElement.style.pointerEvents = 'none';

    const marker = new mapboxgl.Marker({
      element: markerElement,
      anchor: 'bottom',
      offset: [
        Number(horizontalOffset || 0),
        0
      ]
    })
      .setLngLat([
        longitude,
        latitude
      ])
      .addTo(freeRunTripMapboxSearchMap);

    mapboxRunTripSearchPreviewMarkers.push(
      marker
    );
  }

  // 출발지 S
  addSearchMarker(
    'S',
    'start',
    originLatLng,
    isReturnToStartRoute ? -19 : 0
  );

  // 경유지 1, 2, 3
  draft.waypoints.forEach(
    function (waypoint, index) {
      addSearchMarker(
        String(index + 1),
        'waypoint',
        getRunTripPlaceLatLng(waypoint)
      );
    }
  );

  // 도착지 D
  addSearchMarker(
    'D',
    'destination',
    destinationLatLng,
    isReturnToStartRoute ? 19 : 0
  );
}

function initializeRunTripSearchRouteLayer() {
  const searchMap = freeRunTripMapboxSearchMap;

  if (!searchMap || !searchMap.isStyleLoaded()) {
    return false;
  }

  if (!searchMap.getSource(RUNTRIP_SEARCH_ROUTE_SOURCE_ID)) {
    searchMap.addSource(RUNTRIP_SEARCH_ROUTE_SOURCE_ID, {
      type: 'geojson',
      data: {
        type: 'Feature',
        properties: {},
        geometry: {
          type: 'LineString',
          coordinates: []
        }
      }
    });
  }

  if (!searchMap.getLayer(RUNTRIP_SEARCH_ROUTE_LAYER_ID)) {
    searchMap.addLayer({
  id: RUNTRIP_SEARCH_ROUTE_LAYER_ID,
  type: 'line',
  source: RUNTRIP_SEARCH_ROUTE_SOURCE_ID,
  slot: 'top',
  layout: {
    'line-cap': 'round',
    'line-join': 'round'
  },
      paint: {
        'line-color': '#76e4d2',
        'line-width': 6,
        'line-opacity': 0.95
      }
    });
  }

  return true;
}

function updateRunTripSearchRouteLine(coordinates) {
  if (!initializeRunTripSearchRouteLayer()) {
    return;
  }

  const points = Array.isArray(coordinates)
    ? coordinates
        .filter(function (point) {
          return (
            Array.isArray(point) &&
            point.length >= 2 &&
            Number.isFinite(Number(point[0])) &&
            Number.isFinite(Number(point[1]))
          );
        })
        .map(function (point) {
          return [
            Number(point[1]),
            Number(point[0])
          ];
        })
    : [];

  const source = freeRunTripMapboxSearchMap.getSource(
    RUNTRIP_SEARCH_ROUTE_SOURCE_ID
  );

  if (!source) {
    return;
  }

  source.setData({
    type: 'Feature',
    properties: {},
    geometry: {
      type: 'LineString',
      coordinates: points.length >= 2 ? points : []
    }
  });
}

// 검색 화면에서 현재 설정된 장소들 사이의 보행 경로 표시
async function renderRunTripSearchRoute() {
  const requestId = ++runTripSearchRouteRequestId;
  const draft = getRunTripDraft();

  updateRunTripSearchRouteLine([]);

  if (!draft.origin) {
    return;
  }

  const selectedPlaces = [
    draft.origin,
    ...draft.waypoints
  ];

  if (draft.destination) {
    selectedPlaces.push(draft.destination);
  }

  // 최소 두 지점이 있어야 경로 계산 가능
  if (selectedPlaces.length < 2) {
    return;
  }

  const destination =
    selectedPlaces[selectedPlaces.length - 1];

  const intermediatePlaces =
    selectedPlaces.slice(1, -1);

  const originPoint =
    convertRunTripPlaceToRoutePoint(draft.origin);

  const destinationPoint =
    convertRunTripPlaceToRoutePoint(destination);

  const waypointPoints =
    intermediatePlaces.map(
      convertRunTripPlaceToRoutePoint
    );

  if (
    !originPoint ||
    !destinationPoint ||
    waypointPoints.some(function (point) {
      return !point;
    })
  ) {
    return;
  }

  try {
    let routeCoordinates = null;

    // 이미 계산된 전체 보행 경로가 있으면 재사용
    if (
      draft.destination &&
      latestRunTripRouteSummary &&
      Array.isArray(latestRunTripRouteSummary.coordinates)
    ) {
      routeCoordinates =
        latestRunTripRouteSummary.coordinates;
    } else {
      // 도착지 미설정 시 마지막 경유지까지 부분 경로 계산
      const result = await requestRunTripRoute(
        originPoint,
        destinationPoint,
        waypointPoints,
        getRunTripPlaceDisplayName(draft.origin) || '출발지',
        getRunTripPlaceDisplayName(destination) || '마지막 지점',
        {
          autoAdjustDestination: false,
          destinationPlaceId: ''
        }
      );

      routeCoordinates = result.coordinates;
    }

    // 검색 화면이 닫히거나 새 요청이 시작되면 이전 결과 무시
    if (
      requestId !== runTripSearchRouteRequestId ||
      runTripSearchScreen.classList.contains('hidden')
    ) {
      return;
    }

    updateRunTripSearchRouteLine(routeCoordinates);
  } catch (error) {
    if (requestId !== runTripSearchRouteRequestId) {
      return;
    }

    console.warn(
      'RunTrip 검색 지도 보행 경로 표시 실패:',
      error
    );

    updateRunTripSearchRouteLine([]);
  }
}


function clearMapboxRunTripPreviewMarkers() {
  mapboxRunTripPreviewMarkers.forEach(
    function (marker) {
      marker.remove();
    }
  );

  mapboxRunTripPreviewMarkers = [];
}
function createRunTripFollowMarkerIcon() {
  return L.divIcon({
    className: 'runtrip-follow-marker',
    html: `
      <div class="runtrip-follow-marker-pulse">
        <span></span>
      </div>
    `,
    iconSize: [34, 34],
    iconAnchor: [17, 17]
  });
}
function updateMapboxRunTripFollowMarker(
  latLng
) {
  if (
    !freeRunTripMapboxMainMap ||
    !Array.isArray(latLng) ||
    latLng.length < 2
  ) {
    return;
  }

  const latitude =
    Number(latLng[0]);

  const longitude =
    Number(latLng[1]);

  if (
    !Number.isFinite(latitude) ||
    !Number.isFinite(longitude)
  ) {
    return;
  }

  const lngLat = [
    longitude,
    latitude
  ];

  if (!mapboxRunTripFollowMarker) {
    const markerElement =
      document.createElement('div');

    markerElement.className =
      'runtrip-follow-marker';

    markerElement.innerHTML = `
      <div class="runtrip-follow-marker-pulse">
        <span></span>
      </div>
    `;

    mapboxRunTripFollowMarker =
      new mapboxgl.Marker({
        element: markerElement,
        anchor: 'center'
      })
        .setLngLat(lngLat)
        .addTo(
          freeRunTripMapboxMainMap
        );

    return;
  }

  mapboxRunTripFollowMarker.setLngLat(
    lngLat
  );
}
function clearRunTripMapPreview() {
  runTripPreviewLayer.clearLayers();
}

function clearRunTripVisualState() {
  /* RunTrip에서 만든 모든 지도 요소를 한 번에 정리한다.
     취소·종료·다른 탭 이동 시 같은 함수를 사용해
     일반 러닝 지도에 예정/실제 경로가 남는 것을 방지한다. */
  clearRunTripMapPreview();

  clearMapboxRunTripPlannedRoute();
  clearMapboxRunTripActualRoute();
  clearMapboxRunTripPreviewMarkers();

  runTripActualRouteLines.forEach(function (line) {
    if (line && map.hasLayer(line)) {
      map.removeLayer(line);
    }
  });

  runTripActualRouteLines = [];
  runTripActualRouteLine = null;

  if (runTripFollowMarker) {
    if (map.hasLayer(runTripFollowMarker)) {
      map.removeLayer(runTripFollowMarker);
    }

    runTripFollowMarker = null;
  }
  if (mapboxRunTripFollowMarker) {
  mapboxRunTripFollowMarker.remove();

  mapboxRunTripFollowMarker = null;
}
}
function getRunTripPreviewVisibleMapGeometry() {
  if (!freeRunTripMapboxMainMap) {
    return null;
  }

  const mapboxContainer =
    freeRunTripMapboxMainMap.getContainer();

  if (!mapboxContainer) {
    return null;
  }

  const mapRect =
    mapboxContainer.getBoundingClientRect();

  if (
    !Number.isFinite(mapRect.width) ||
    !Number.isFinite(mapRect.height) ||
    mapRect.width <= 0 ||
    mapRect.height <= 0
  ) {
    return null;
  }

  let visibleTop = mapRect.top;
  let visibleBottom = mapRect.bottom;

    const visibleTopPanel = isRunTripFollowing
    ? getRunTripVisibleTopPanel()
    : runTripEditorCard;

  if (
    visibleTopPanel &&
    visibleTopPanel.getClientRects().length > 0 &&
    window.getComputedStyle(visibleTopPanel).visibility !== 'hidden'
  ) {
    const editorRect =
      visibleTopPanel.getBoundingClientRect();

    if (
      editorRect.bottom > mapRect.top &&
      editorRect.top < mapRect.bottom
    ) {
      visibleTop = Math.min(
        mapRect.bottom,
        Math.max(
          mapRect.top,
          editorRect.bottom + 12
        )
      );
    }
  }

  if (
    appBottomNavigation &&
    !appBottomNavigation.classList.contains('hidden')
  ) {
    const navigationRect =
      appBottomNavigation.getBoundingClientRect();

    if (
      navigationRect.bottom > mapRect.top &&
      navigationRect.top < mapRect.bottom
    ) {
      visibleBottom = Math.max(
        mapRect.top,
        Math.min(
          mapRect.bottom,
          navigationRect.top - 12
        )
      );
    }
  }

  if (visibleBottom <= visibleTop) {
    return null;
  }

  const fullCenterY =
    (mapRect.top + mapRect.bottom) / 2;

  const visibleCenterY =
    (visibleTop + visibleBottom) / 2;

  return {
    mapRect: mapRect,
    visibleTop: visibleTop,
    visibleBottom: visibleBottom,
    verticalOffset:
      Math.round(
        visibleCenterY - fullCenterY
      ),
    topPadding:
      Math.max(
        24,
        Math.round(
          visibleTop - mapRect.top + 24
        )
      ),
    bottomPadding:
      Math.max(
        24,
        Math.round(
          mapRect.bottom - visibleBottom + 24
        )
      )
  };
}

function centerRunTripPreviewMapOnPlace(
  latLng,
  options = {}
) {
  if (
    !freeRunTripMapboxMainMap ||
    !Array.isArray(latLng) ||
    latLng.length < 2
  ) {
    return false;
  }

  const latitude = Number(latLng[0]);
  const longitude = Number(latLng[1]);

  if (
    !Number.isFinite(latitude) ||
    !Number.isFinite(longitude)
  ) {
    return false;
  }

  freeRunTripMapboxMainMap.resize();

  const geometry =
    getRunTripPreviewVisibleMapGeometry();

  if (!geometry) {
    return false;
  }

  const currentZoom =
    Number(freeRunTripMapboxMainMap.getZoom());

  const targetZoom =
    Number.isFinite(Number(options.zoom))
      ? Number(options.zoom)
      : Math.max(
          15,
          Math.min(
            16,
            Number.isFinite(currentZoom)
              ? currentZoom
              : 15
          )
        );

        freeRunTripMapboxMainMap.easeTo({
    center: [
      longitude,
      latitude
    ],
    zoom: targetZoom,
    offset: [
      0,
      geometry.verticalOffset
    ],
    duration:
      options.animate === true
        ? 350
        : 0
  });

  return true;
}

function restoreRunTripPreviewCameraAfterSearch() {
  if (!freeRunTripMapboxMainMap) {
    pendingRunTripPreviewFocusLatLng = null;
    return;
  }

  freeRunTripMapboxMainMap.resize();

  /*
    검색창은 Mapbox 컨테이너를 display:none 상태로 만든다.
    그 상태에서 실행된 fitBounds/easeTo는 iPhone Safari에서
    이전 손가락 이동 카메라를 그대로 남길 수 있다.

    검색 화면이 닫혀 실제 지도 크기가 복구된 다음 카메라를 다시
    적용해, 사용자가 지도를 움직였더라도 다음 장소 선택 시 항상
    새 장소/새 경로로 이동하도록 한다.
  */
  if (
    latestRunTripRouteSummary &&
    latestRunTripRouteSummary.bounds
  ) {
    fitRunTripMapBounds(
      latestRunTripRouteSummary.bounds
    );

    pendingRunTripPreviewFocusLatLng = null;
    return;
  }

  if (pendingRunTripPreviewFocusLatLng) {
    centerRunTripPreviewMapOnPlace(
      pendingRunTripPreviewFocusLatLng,
      {
        animate: false
      }
    );
  }

  pendingRunTripPreviewFocusLatLng = null;
}

function getRunTripMapFitOptions() {
  const mapContainer = map.getContainer();

  const routeEditor = runTripEditorCard;

  const mapRect = mapContainer.getBoundingClientRect();

  let coveredTopHeight = 0;

  if (routeEditor) {
    const editorRect = routeEditor.getBoundingClientRect();

    coveredTopHeight = Math.max(
      0,
      Math.min(editorRect.bottom, mapRect.bottom) -
        Math.max(editorRect.top, mapRect.top)
    );
  }

  const horizontalPadding = 36;
  const markerPadding = 48;
  const topPadding = Math.max(
    120,
    Math.round(coveredTopHeight + markerPadding)
  );

  return {
    paddingTopLeft: [
      horizontalPadding,
      topPadding
    ],

    paddingBottomRight: [
      horizontalPadding,
      110
    ],

    maxZoom: 16,
    animate: true
  };
}

function fitRunTripMapBounds(bounds) {
  if (!bounds || !bounds.isValid()) {
    return;
  }

  map.invalidateSize({
    pan: false
  });

  map.fitBounds(
    bounds,
    getRunTripMapFitOptions()
  );

  if (!freeRunTripMapboxMainMap) {
    return;
  }

  freeRunTripMapboxMainMap.resize();

  const southWest =
    bounds.getSouthWest();

  const northEast =
    bounds.getNorthEast();

  if (
    !southWest ||
    !northEast
  ) {
    return;
  }

  const visibleGeometry =
    getRunTripPreviewVisibleMapGeometry();

  /*
    검색 화면에서 Mapbox가 display:none이면 실제 크기가 0이므로
    여기서 억지로 fitBounds하지 않는다. 검색 화면이 닫힐 때
    restoreRunTripPreviewCameraAfterSearch()가 다시 적용한다.
  */
  if (!visibleGeometry) {
    return;
  }

  const horizontalPadding = 36;

  freeRunTripMapboxMainMap.fitBounds(
    [
      [
        southWest.lng,
        southWest.lat
      ],

      [
        northEast.lng,
        northEast.lat
      ]
    ],
    {
      padding: {
        top:
          visibleGeometry.topPadding,

        bottom:
          visibleGeometry.bottomPadding,

        left:
          horizontalPadding,

        right:
          horizontalPadding
      },

      maxZoom: 16,

      duration: 500
    }
  );
}
function getRunTripRouteUrl() {
  if (
    window.location.hostname === 'localhost' ||
    window.location.hostname === '127.0.0.1'
  ) {
    return 'https://freeruntrip.vercel.app/api/runtrip-route';
  }

  return '/api/runtrip-route';
}
function convertRunTripPlaceToRoutePoint(
  place,
  recalculateDestination = false
) {
  const latLng = recalculateDestination === true
    ? window.FreeRunTripDestination.getRoutingLatLng(place)
    : getRunTripPlaceLatLng(place);

  if (!latLng) {
    return null;
  }

  return {
    lat: latLng[0],
    lng: latLng[1]
  };
}

function getRunTripAutomaticDestinationOptions(draft) {
  const place = draft.destination;

  const savedPoint =
    window.FreeRunTripDestination.copyNavigationPoint(place);

  const keepExistingPoint =
    savedPoint && savedPoint.source !== 'mapbox-walking';

  const autoAdjustDestination =
    Boolean(place) &&
    !draft.returnToStart &&
    !keepExistingPoint &&
    place.isCurrentLocation !== true &&
    place.type !== 'current-location';

  // 실제 선택한 장소와 연결이 확인된 ID만 사용한다.
  // 단순 지도 터치의 역지오코딩 주소 ID는 사용하지 않는다.
  const matchedPlaceId = String(
    place?.matchedGooglePlaceId || ''
  ).trim();

  const isGooglePlace = [
    'google-places',
    'google-cafe-icon',
    'google-convenience-icon',
    'google-bar-icon'
  ].includes(place?.source);

  const destinationPlaceId = autoAdjustDestination
    ? matchedPlaceId || (
        isGooglePlace
          ? String(place.googlePlaceId || place.id || '').trim()
          : ''
      )
    : '';

  return {
    autoAdjustDestination,
    destinationPlaceId
  };
}

function isRunTripRoutePreviewCurrent(draft, requestId) {
  const current = getRunTripDraft();

  return (
    requestId === runTripRouteRequestId &&
    current.origin === draft.origin &&
    current.destination === draft.destination &&
    current.returnToStart === draft.returnToStart &&
    current.waypoints.length === draft.waypoints.length &&
    current.waypoints.every(
      (point, index) => point === draft.waypoints[index]
    )
  );
}

async function requestRunTripRoute(
  origin,
  destination,
  waypoints,
  originName,
  destinationName,
  destinationOptions = {}
) {
  const response = await fetch(getRunTripRouteUrl(), {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      origin,
      destination,
      waypoints,
      originName,
      destinationName,
      destinationPlaceId:
        destinationOptions.destinationPlaceId || '',
      autoAdjustDestination:
        destinationOptions.autoAdjustDestination === true
    })
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(
      data.error || '실제 보행 경로를 불러오지 못했어요.'
    );
  }

  return data;
}
async function renderRunTripMapPreview(prefetchedRoute = null) {
  const requestId = ++runTripRouteRequestId;

  isRunTripRoutePreviewLoading = true;

  latestRunTripRouteSummary = null;

  clearRunTripMapPreview();
  clearMapboxRunTripPlannedRoute();
  clearMapboxRunTripPreviewMarkers();

  const draft = getRunTripDraft();

  const previewMarkers = [];

  const originLatLng = getRunTripPlaceLatLng(draft.origin);

  if (originLatLng) {
    previewMarkers.push({
      label: 'S',
      type: 'start',
      latLng: originLatLng
    });
  }

  draft.waypoints.forEach(function (waypoint, index) {
    const waypointLatLng = getRunTripPlaceLatLng(waypoint);

    if (!waypointLatLng) {
      return;
    }

    previewMarkers.push({
      label: String(index + 1),
      type: 'waypoint',
      latLng: waypointLatLng
    });
  });

    const destinationLatLng = getRunTripPlaceLatLng(
    draft.destination
  );

  const isReturnToStartRoute =
    draft.returnToStart === true &&
    isSameRunTripLatLng(
      originLatLng,
      destinationLatLng
    );

  if (originLatLng) {
    const originMarker =
      previewMarkers.find(function (marker) {
        return marker.type === 'start';
      });

    if (originMarker) {
      originMarker.horizontalOffset =
        isReturnToStartRoute ? -19 : 0;
    }
  }

  if (destinationLatLng) {
    previewMarkers.push({
      label: 'D',
      type: 'destination',
      latLng: destinationLatLng,
      horizontalOffset:
        isReturnToStartRoute ? 19 : 0
    });
  }

  if (previewMarkers.length === 0) {
  isRunTripRoutePreviewLoading = false;
  return;
  }

  previewMarkers.forEach(function (marker) {
    L.marker(marker.latLng, {
      icon: createRunTripPreviewMarkerIcon(
        marker.label,
        marker.type,
        marker.horizontalOffset || 0
      ),
      interactive: false
    }).addTo(runTripPreviewLayer);

    createMapboxRunTripPreviewMarker(
      marker.label,
      marker.type,
      marker.latLng,
      marker.horizontalOffset || 0
    );
  });

  
if (!originLatLng || !destinationLatLng) {
  const markerBounds = L.latLngBounds(
    previewMarkers.map(function (marker) {
      return marker.latLng;
    })
  );

  fitRunTripMapBounds(markerBounds);

  // 출발지와 경유지가 있어야 부분 경로 계산
  if (
    !originLatLng ||
    draft.waypoints.length === 0
  ) {
    isRunTripRoutePreviewLoading = false;
    return;
  }

  // 마지막 경유지를 임시 도착점으로 사용
  const lastWaypoint =
    draft.waypoints[draft.waypoints.length - 1];

  const intermediateWaypoints =
    draft.waypoints.slice(0, -1);

  const originPoint =
    convertRunTripPlaceToRoutePoint(draft.origin);

  const destinationPoint =
    convertRunTripPlaceToRoutePoint(lastWaypoint);

  const waypointPoints =
    intermediateWaypoints.map(
      convertRunTripPlaceToRoutePoint
    );

  if (
    !originPoint ||
    !destinationPoint ||
    waypointPoints.some(function (point) {
      return !point;
    })
  ) {
    isRunTripRoutePreviewLoading = false;
    return;
  }

  try {
    const partialRoute = await requestRunTripRoute(
      originPoint,
      destinationPoint,
      waypointPoints,
      getRunTripPlaceDisplayName(draft.origin) || '출발지',
      getRunTripPlaceDisplayName(lastWaypoint) || '마지막 경유지',
      {
        autoAdjustDestination: false,
        destinationPlaceId: ''
      }
    );

    // 경유지 변경 중 도착한 이전 응답은 무시
    if (!isRunTripRoutePreviewCurrent(draft, requestId)) {
      return;
    }

    const coordinates = partialRoute.coordinates;

    if (
      !Array.isArray(coordinates) ||
      coordinates.length < 2
    ) {
      throw new Error('부분 보행 경로 좌표가 없습니다.');
    }

    // 기존 마커를 유지한 채 경로선만 추가
    L.polyline(coordinates, {
      color: '#76e4d2',
      weight: 6,
      opacity: 0.95,
      lineCap: 'round',
      lineJoin: 'round'
    }).addTo(runTripPreviewLayer);

    updateMapboxRunTripPlannedRoute(
      coordinates,
      partialRoute.legSteps
    );

    isRunTripRoutePreviewLoading = false;
  } catch (error) {
    if (!isRunTripRoutePreviewCurrent(draft, requestId)) {
      return;
    }

    isRunTripRoutePreviewLoading = false;

    console.warn(
      'RunTrip 부분 경로 계산 실패:',
      error
    );

    runTripStatus.textContent =
      '부분 경로를 표시하지 못했어요. 장소를 확인해 주세요.';
  }

  return;
}


  const originPoint = convertRunTripPlaceToRoutePoint(
    draft.origin
  );

  const destinationPoint = convertRunTripPlaceToRoutePoint(
    draft.destination,
    draft.returnToStart !== true
  );

  const waypointPoints = draft.waypoints
    .map(convertRunTripPlaceToRoutePoint)
    .filter(Boolean);

  runTripStatus.textContent =
    '실제 보행 경로를 찾고 있어요…';

  try {
    const outwardRoute = prefetchedRoute || await requestRunTripRoute(
     originPoint,
     destinationPoint,
     waypointPoints,
     getRunTripPlaceDisplayName(draft.origin) || '출발지',
     getRunTripPlaceDisplayName(draft.destination) || '도착지',
     getRunTripAutomaticDestinationOptions(draft)
  );

  if (!isRunTripRoutePreviewCurrent(draft, requestId)) {
     return;
  }

    let routeCoordinates = outwardRoute.coordinates || [];
    let totalDistanceMeters =
      Number(outwardRoute.distanceMeters) || 0;

    let totalDurationSeconds =
      Number(outwardRoute.durationSeconds) || 0;

    if (
  !Array.isArray(routeCoordinates) ||
  routeCoordinates.length < 2 ||
  !routeCoordinates.every(point =>
    Array.isArray(point) &&
    point.length >= 2 &&
    window.FreeRunTripDestination.getPlaceLatLng({
      latitude: point[0],
      longitude: point[1]
    })
  )
) {
  throw new Error(
    '실제 보행 경로 좌표를 찾지 못했어요.'
  );
}

const resolvedDestination =
  window.FreeRunTripDestination.withAutomaticNavigationPoint(
    draft.destination,
    outwardRoute,
    {
      returnToStart: draft.returnToStart
    }
  );

const resolvedDestinationPoint =
  getRunTripPlaceLatLng(resolvedDestination);

const destinationMarker = previewMarkers.find(
  marker => marker.type === 'destination'
);

if (destinationMarker && resolvedDestinationPoint) {
  destinationMarker.latLng = resolvedDestinationPoint;
}

    clearRunTripMapPreview();
    clearMapboxRunTripPreviewMarkers();

    L.polyline(routeCoordinates, {
      color: '#76e4d2',
      weight: 6,
      opacity: 0.95,
      lineCap: 'round',
      lineJoin: 'round'
    }).addTo(runTripPreviewLayer);
    updateMapboxRunTripPlannedRoute(
  routeCoordinates,
  outwardRoute.legSteps
);

    previewMarkers.forEach(function (marker) {
      L.marker(marker.latLng, {
        icon: createRunTripPreviewMarkerIcon(
          marker.label,
          marker.type,
          marker.horizontalOffset || 0
        ),
        interactive: false
      }).addTo(runTripPreviewLayer);

      createMapboxRunTripPreviewMarker(
        marker.label,
        marker.type,
        marker.latLng,
        marker.horizontalOffset || 0
      );
    });

    const routeBounds = L.latLngBounds(routeCoordinates);

    fitRunTripMapBounds(routeBounds);

    const distanceKm = totalDistanceMeters / 1000;

const durationMinutes = Math.max(
  1,
  Math.round(totalDurationSeconds / 60)
);

latestRunTripRouteSummary = {
  snappedWaypoints: Array.isArray(outwardRoute.snappedWaypoints)
    ? outwardRoute.snappedWaypoints
    : [],

  distanceKm: distanceKm,
  durationMinutes: durationMinutes,
  bounds: routeBounds,
  provider:
    outwardRoute.provider ||
    'mapbox',
  navigationSegments:
    Array.isArray(outwardRoute.navigationSegments)
      ? outwardRoute.navigationSegments
      : [],
  legNavigationSegments:
  Array.isArray(
    outwardRoute.legNavigationSegments
  )
    ? outwardRoute
        .legNavigationSegments
        .map(function (segments) {
          return Array.isArray(segments)
            ? segments
            : [];
        })
    : [],

  steps:
    Array.isArray(outwardRoute.steps)
      ? outwardRoute.steps
      : [],
  legSteps:
  Array.isArray(
    outwardRoute.legSteps
  )
    ? outwardRoute.legSteps.map(
        function (steps) {
          return Array.isArray(steps)
            ? steps
            : [];
        }
      )
    : [],
  legCoordinates:
    Array.isArray(outwardRoute.legCoordinates)
      ? outwardRoute.legCoordinates.map(
          function (leg) {
            return Array.isArray(leg)
              ? leg.map(function (point) {
                  return [
                    Number(point[0]),
                    Number(point[1])
                  ];
                })
              : [];
          }
        )
      : [],
  coordinates: routeCoordinates.map(function (point) {
    return [point[0], point[1]];
  })
};
isRunTripRoutePreviewLoading = false;

        selectedRunTripDestination = resolvedDestination;

    return true;
  } catch (error) {
    if (!isRunTripRoutePreviewCurrent(draft, requestId)) {
      return;
    }

    latestRunTripRouteSummary = null;

    isRunTripRoutePreviewLoading = false;

    runTripStatus.textContent =
      error.message || '실제 보행 경로를 불러오지 못했어요.';

    const destinationMarker = previewMarkers.find(
      marker => marker.type === 'destination'
    );

    if (destinationMarker) {
      destinationMarker.latLng =
        getRunTripPlaceLatLng(draft.destination);
    }

    try {
      clearRunTripMapPreview();
      clearMapboxRunTripPlannedRoute();
      clearMapboxRunTripPreviewMarkers();

      previewMarkers.forEach(function (marker) {
        L.marker(marker.latLng, {
          icon: createRunTripPreviewMarkerIcon(
            marker.label,
            marker.type,
            marker.horizontalOffset || 0
          ),
          interactive: false
        }).addTo(runTripPreviewLayer);

        createMapboxRunTripPreviewMarker(
          marker.label,
          marker.type,
          marker.latLng,
          marker.horizontalOffset || 0
        );
      });

      const fallbackPath = previewMarkers.map(
        marker => marker.latLng
      );

      if (fallbackPath.length >= 2) {
        L.polyline(fallbackPath, {
          color: '#76e4d2',
          weight: 6,
          opacity: 0.8,
          lineCap: 'round',
          lineJoin: 'round'
        }).addTo(runTripPreviewLayer);
      }

      fitRunTripMapBounds(
        L.latLngBounds(fallbackPath)
      );
    } catch (restoreError) {
      console.error(
        'RunTrip original markers could not be restored:',
        restoreError
      );
    }

    console.error('RunTrip route preview error:', error);
    return false;
  }
}

function openRunTripPanel() {
  // STEP A-22-6-8-12
  // RunTrip 진입 시 지도 스타일 즉시 로딩
  frtStartMainStyle();

  map.getContainer().style.display = 'none';

const mapboxMainContainer =
  document.getElementById('mapboxMainMap');

if (mapboxMainContainer) {
  mapboxMainContainer.style.display =
    'block';
}

if (freeRunTripMapboxMainMap) {
  requestAnimationFrame(function () {
    freeRunTripMapboxMainMap.resize();
  });
}

  controlsSection.style.display = 'none';
  recordsSection.classList.add('hidden');
  recordDetail.classList.add('hidden');
  profileFeedScreen.classList.add('hidden');
  monthlyReportScreen.classList.add('hidden');

  runTripPanel.classList.remove('hidden');

  requestAnimationFrame(function () {
   requestAnimationFrame(function () {
    map.invalidateSize({
      pan: false
    });

    renderRunTripMapPreview();
  });
});
}

function closeRunTripPanel() {
  stopRunTripFollowing({
    restoreRoute: false
  });

  runTripRouteRequestId++;

  /* RunTrip 준비 화면에서 취소한 경우에도
     이전 출발지·경유지·도착지와 지도 경로를 모두 초기화한다. */
  resetRunTripDraftState();
  clearRunTripVisualState();

  runTripPanel.classList.add('hidden');
  controlsSection.style.display = 'flex';
  recordsSection.classList.remove('hidden');

  setTimeout(function () {
    map.invalidateSize();
  }, 100);
}
const monthlyReportScreen = document.getElementById('monthlyReportScreen');
const backFromMonthlyReportBtn = document.getElementById('backFromMonthlyReportBtn');

const monthlyReportTitle = document.getElementById('monthlyReportTitle');
const monthlyReportSubtitle = document.getElementById('monthlyReportSubtitle');
const monthlyDistanceChart = document.getElementById('monthlyDistanceChart');
const monthlyReportRecentRuns = document.getElementById('monthlyReportRecentRuns');

const analysisDistance = document.getElementById('analysisDistance');
const analysisRunCount = document.getElementById('analysisRunCount');
const analysisAveragePace = document.getElementById('analysisAveragePace');
function updateAnalysisPaceDisplay(showNumeric) {
  const emotionalPace =
    analysisAveragePace.dataset.emotionalPace || '아직 기록 없음';
  const numericPace =
    analysisAveragePace.dataset.numericPace || '--\'--"';

  analysisAveragePace.dataset.showing =
    showNumeric ? 'numeric' : 'emotional';

  analysisAveragePace.textContent =
    showNumeric ? numericPace : emotionalPace;

  analysisAveragePace.setAttribute(
    'aria-label',
    showNumeric
      ? `평균 페이스 ${numericPace}. 누르면 감성 페이스 보기`
      : `${emotionalPace}. 누르면 평균 숫자 페이스 보기`
  );
}

analysisAveragePace.addEventListener('click', function () {
  updateAnalysisPaceDisplay(
    analysisAveragePace.dataset.showing !== 'numeric'
  );
});
const analysisTotalDuration = document.getElementById('analysisTotalDuration');

const analysisMoodTitle = document.getElementById('analysisMoodTitle');
const analysisTopMood = document.getElementById('analysisTopMood');
const analysisMoodDescription = document.getElementById('analysisMoodDescription');
const analysisMoodRanking = document.getElementById('analysisMoodRanking');

const analysisChartTitle = document.getElementById('analysisChartTitle');
const analysisRecentTitle = document.getElementById('analysisRecentTitle');

const longTermStatsSection = document.getElementById('longTermStatsSection');
const longTermStatsTitle = document.getElementById('longTermStatsTitle');
const averageRunsPerWeek = document.getElementById('averageRunsPerWeek');
const averageDistancePerRun = document.getElementById('averageDistancePerRun');
const longTermAveragePace = document.getElementById('longTermAveragePace');
const averageDurationPerRun = document.getElementById('averageDurationPerRun');

const analysisTabs = document.querySelectorAll('.analysis-tab');
const previousPeriodBtn = document.getElementById('previousPeriodBtn');
const nextPeriodBtn = document.getElementById('nextPeriodBtn');

let selectedAnalysisMode = 'week';
let selectedAnalysisDate = new Date();

function parseRecordDate(dateText) {
  const match = String(dateText || '').match(
    /(\d{4})\D+(\d{1,2})\D+(\d{1,2})/
  );

  if (!match) {
    return null;
  }

  return new Date(
    Number(match[1]),
    Number(match[2]) - 1,
    Number(match[3])
  );
}

function durationToSeconds(durationText) {
  const parts = String(
    durationText || '0:00'
  )
    .split(':')
    .map(Number);

  if (
    parts.some(function (part) {
      return !Number.isFinite(part);
    })
  ) {
    return 0;
  }

  if (parts.length === 3) {
    return (
      parts[0] * 3600 +
      parts[1] * 60 +
      parts[2]
    );
  }

  if (parts.length === 2) {
    return (
      parts[0] * 60 +
      parts[1]
    );
  }

  return 0;
}

function formatAnalysisDuration(totalSeconds) {
  const safeSeconds = Math.max(0, Math.round(totalSeconds));
  const hours = Math.floor(safeSeconds / 3600);
  const minutes = Math.floor((safeSeconds % 3600) / 60);

  if (hours > 0) {
    return `${hours}:${String(minutes).padStart(2, '0')}`;
  }

  return `${minutes}:00`;
}

function formatAveragePace(totalSeconds, totalDistanceKm) {
  if (!totalDistanceKm || totalDistanceKm <= 0) {
    return `--'--"`;
  }

  const paceSeconds = totalSeconds / totalDistanceKm;
  const minutes = Math.floor(paceSeconds / 60);
  const seconds = Math.floor(paceSeconds % 60);

  return `${minutes}'${String(seconds).padStart(2, '0')}"`;
}

function getStartOfWeek(date) {
  const copiedDate = new Date(date);
  const day = copiedDate.getDay();
  const diff = day === 0 ? -6 : 1 - day;

  copiedDate.setDate(copiedDate.getDate() + diff);
  copiedDate.setHours(0, 0, 0, 0);

  return copiedDate;
}

function getEndOfWeek(date) {
  const start = getStartOfWeek(date);
  const end = new Date(start);

  end.setDate(start.getDate() + 6);
  end.setHours(23, 59, 59, 999);

  return end;
}

function isSameDate(dateA, dateB) {
  return (
    dateA.getFullYear() === dateB.getFullYear() &&
    dateA.getMonth() === dateB.getMonth() &&
    dateA.getDate() === dateB.getDate()
  );
}

function getAnalysisRecords() {
  const validRecords = runRecords.filter(function (record) {
    return Number(record.distance) > 0;
  });

  if (selectedAnalysisMode === 'all') {
    return validRecords;
  }

  return validRecords.filter(function (record) {
    const recordDate = parseRecordDate(record.date);

    if (!recordDate) {
      return false;
    }

    if (selectedAnalysisMode === 'week') {
      const startOfWeek = getStartOfWeek(selectedAnalysisDate);
      const endOfWeek = getEndOfWeek(selectedAnalysisDate);

      return recordDate >= startOfWeek && recordDate <= endOfWeek;
    }

    if (selectedAnalysisMode === 'month') {
      return (
        recordDate.getFullYear() === selectedAnalysisDate.getFullYear() &&
        recordDate.getMonth() === selectedAnalysisDate.getMonth()
      );
    }

    if (selectedAnalysisMode === 'year') {
      return recordDate.getFullYear() === selectedAnalysisDate.getFullYear();
    }

    return false;
  });
}

function getMoodSummary(records) {
  const moodCount = {};

  records.forEach(function (record) {
    const mood = record.emotionalPace || '마음 환기 Pace';

    if (!moodCount[mood]) {
      moodCount[mood] = 0;
    }

    moodCount[mood]++;
  });

  const ranking = Object.entries(moodCount)
    .map(function ([mood, count]) {
      return { mood, count };
    })
    .sort(function (a, b) {
      return b.count - a.count;
    });

  return ranking;
}

function getPeriodTitle() {
  const year = selectedAnalysisDate.getFullYear();
  const month = selectedAnalysisDate.getMonth();

  if (selectedAnalysisMode === 'week') {
    const start = getStartOfWeek(selectedAnalysisDate);
    const end = getEndOfWeek(selectedAnalysisDate);

    return `${start.getMonth() + 1}월 ${start.getDate()}일 ~ ${end.getMonth() + 1}월 ${end.getDate()}일`;
  }

  if (selectedAnalysisMode === 'month') {
    return `${year}년 ${month + 1}월`;
  }

  if (selectedAnalysisMode === 'year') {
    return `${year}년`;
  }

  const datedRecords = runRecords
    .map(function (record) {
      return parseRecordDate(record.date);
    })
    .filter(Boolean)
    .sort(function (a, b) {
      return a - b;
    });

  if (datedRecords.length === 0) {
    return '전체 기간';
  }

  const firstYear = datedRecords[0].getFullYear();
  const lastYear = datedRecords[datedRecords.length - 1].getFullYear();

  return firstYear === lastYear
    ? `${firstYear}년 전체`
    : `${firstYear}년 ~ ${lastYear}년`;
}

function renderMoodReport(records) {
  const ranking = getMoodSummary(records);

  if (ranking.length === 0) {
    analysisTopMood.textContent = '아직 선택된 Pace Mood가 없습니다';
    analysisMoodDescription.textContent =
      '러닝을 저장하면 감성 Pace가 함께 쌓입니다.';
    analysisMoodRanking.innerHTML = '';
    return;
  }

  const topMood = ranking[0];
  const percentage = Math.round((topMood.count / records.length) * 100);

  analysisTopMood.textContent = topMood.mood;
  analysisMoodDescription.textContent =
    `${topMood.count}회 선택 · 전체 러닝의 ${percentage}%`;

  analysisMoodRanking.innerHTML = ranking
    .slice(0, 3)
    .map(function (item, index) {
      return `
        <div class="mood-ranking-row">
          <span>${index + 1}</span>
          <strong>${item.mood}</strong>
          <em>${item.count}회</em>
        </div>
      `;
    })
    .join('');
}

function renderDistanceChart(records) {
  let chartData = [];
  let title = '';

  if (selectedAnalysisMode === 'week') {
    const start = getStartOfWeek(selectedAnalysisDate);
    const dayLabels = ['월', '화', '수', '목', '금', '토', '일'];

    chartData = dayLabels.map(function (label, index) {
      const targetDate = new Date(start);
      targetDate.setDate(start.getDate() + index);

      const distance = records.reduce(function (sum, record) {
        const recordDate = parseRecordDate(record.date);

        if (recordDate && isSameDate(recordDate, targetDate)) {
          return sum + Number(record.distance);
        }

        return sum;
      }, 0);

      return { label, distance };
    });

    title = '요일별 거리';
  }

  if (selectedAnalysisMode === 'month') {
    const year = selectedAnalysisDate.getFullYear();
    const month = selectedAnalysisDate.getMonth();
    const lastDay = new Date(year, month + 1, 0).getDate();

    chartData = Array.from({ length: lastDay }, function (_, index) {
      const day = index + 1;

      const distance = records.reduce(function (sum, record) {
        const recordDate = parseRecordDate(record.date);

        if (recordDate && recordDate.getDate() === day) {
          return sum + Number(record.distance);
        }

        return sum;
      }, 0);

      return { label: `${day}일`, distance };
    });

    title = '날짜별 거리';
  }

  if (selectedAnalysisMode === 'year') {
    chartData = Array.from({ length: 12 }, function (_, index) {
      const distance = records.reduce(function (sum, record) {
        const recordDate = parseRecordDate(record.date);

        if (recordDate && recordDate.getMonth() === index) {
          return sum + Number(record.distance);
        }

        return sum;
      }, 0);

      return { label: `${index + 1}월`, distance };
    });

    title = '월별 거리';
  }

  if (selectedAnalysisMode === 'all') {
    const yearSet = new Set();

    records.forEach(function (record) {
      const recordDate = parseRecordDate(record.date);

      if (recordDate) {
        yearSet.add(recordDate.getFullYear());
      }
    });

    chartData = Array.from(yearSet)
      .sort(function (a, b) {
        return a - b;
      })
      .map(function (year) {
        const distance = records.reduce(function (sum, record) {
          const recordDate = parseRecordDate(record.date);

          if (recordDate && recordDate.getFullYear() === year) {
            return sum + Number(record.distance);
          }

          return sum;
        }, 0);

        return { label: `${year}`, distance };
      });

    title = '연도별 거리';
  }

  analysisChartTitle.textContent = title;

  const maxDistance = Math.max(
    ...chartData.map(function (item) {
      return item.distance;
    }),
    1
  );

  monthlyDistanceChart.innerHTML = chartData
    .map(function (item) {
      const height =
        item.distance > 0
          ? Math.max(12, Math.round((item.distance / maxDistance) * 125))
          : 4;

      return `
        <div class="monthly-bar-column">
          <span class="monthly-bar-value">
            ${item.distance > 0 ? item.distance.toFixed(1) : ''}
          </span>

          <div
            class="monthly-bar ${item.distance === 0 ? 'empty-bar' : ''}"
            style="height: ${height}px"
          ></div>

          <span class="monthly-bar-date">${item.label}</span>
        </div>
      `;
    })
    .join('');
}

function renderLongTermStats(records, totalDistanceKm, totalDurationSeconds) {

  longTermStatsSection.classList.remove('hidden');

  const runCount = records.length;
  const averageDistance =
    runCount > 0 ? totalDistanceKm / runCount : 0;

  const averageDuration =
    runCount > 0 ? totalDurationSeconds / runCount : 0;

  let weeksInPeriod = 1;

  if (records.length >= 2) {
    const dates = records
      .map(function (record) {
        return parseRecordDate(record.date);
      })
      .filter(Boolean)
      .sort(function (a, b) {
        return a - b;
      });

    const firstDate = dates[0];
    const lastDate = dates[dates.length - 1];

    weeksInPeriod = Math.max(
      1,
      Math.ceil((lastDate - firstDate + 86400000) / 604800000)
    );
  }

  const runsPerWeek = runCount / weeksInPeriod;

  longTermStatsTitle.textContent =
    selectedAnalysisMode === 'all'
      ? '전체 활동 통계'
      : `${getPeriodTitle()} 활동 통계`;

  averageRunsPerWeek.textContent = runsPerWeek.toFixed(1);

  averageDistancePerRun.textContent =
    `${averageDistance.toFixed(1)}km`;

  const moodRanking = getMoodSummary(records);

  longTermAveragePace.textContent =
    moodRanking.length > 0
      ? moodRanking[0].mood
      : '아직 기록 없음';

  averageDurationPerRun.textContent =
    formatAnalysisDuration(averageDuration);
}

function renderRecentRuns(records) {
  if (records.length === 0) {
    monthlyReportRecentRuns.innerHTML = `
      <p class="monthly-empty-message">
        이 기간에 저장된 러닝 기록이 없습니다.
      </p>
    `;
    return;
  }

  monthlyReportRecentRuns.innerHTML = records
    .slice()
    .sort(function (a, b) {
      return (b.id || 0) - (a.id || 0);
    })
    .slice(0, 3)
    .map(function (record) {
      return `
        <div class="monthly-recent-run">
          <div>
            <span class="monthly-recent-run-date">${record.date}</span>
            <strong class="monthly-recent-run-mood">
              ${record.emotionalPace || '마음 환기 Pace'}
            </strong>
          </div>

          <strong class="monthly-recent-run-distance">
            ${record.distance}km
          </strong>
        </div>
      `;
    })
    .join('');
}

function renderMonthlyReport() {
  const records = getAnalysisRecords();

  const totalDistanceKm = records.reduce(function (sum, record) {
    return sum + Number(record.distance);
  }, 0);

  const totalDurationSeconds = records.reduce(function (sum, record) {
    return sum + durationToSeconds(record.duration);
  }, 0);

  const title = getPeriodTitle();

  monthlyReportTitle.textContent = title;
  monthlyReportSubtitle.textContent =
    records.length > 0
      ? `${records.length}번의 러닝이 이 기간을 채우고 있어요`
      : '이 기간의 첫 러닝을 기다리고 있어요';

  analysisDistance.textContent = totalDistanceKm.toFixed(1);
  analysisRunCount.textContent = records.length;
  const periodMoodRanking = getMoodSummary(records);

analysisAveragePace.dataset.emotionalPace =
  periodMoodRanking.length > 0
    ? periodMoodRanking[0].mood
    : records.length > 0
      ? '선택한 Pace 없음'
      : '아직 기록 없음';

analysisAveragePace.dataset.numericPace =
  formatAveragePace(totalDurationSeconds, totalDistanceKm);

updateAnalysisPaceDisplay(false);

  analysisTotalDuration.textContent =
    formatAnalysisDuration(totalDurationSeconds);

  analysisMoodTitle.textContent =
    selectedAnalysisMode === 'week'
      ? '이번 주의 Pace Mood'
      : selectedAnalysisMode === 'month'
        ? '이번 달의 Pace Mood'
        : selectedAnalysisMode === 'year'
          ? '올해 가장 많이 달린 마음'
          : '나를 가장 잘 설명하는 Pace Mood';

  analysisRecentTitle.textContent =
    selectedAnalysisMode === 'all'
      ? '전체 최근 활동'
      : `${title} 최근 활동`;

  renderMoodReport(records);
  renderDistanceChart(records);
  renderLongTermStats(records, totalDistanceKm, totalDurationSeconds);
  renderRecentRuns(records);

  const today = new Date();

  const isCurrentPeriod =
    selectedAnalysisMode === 'all' ||
    (
      selectedAnalysisMode === 'week' &&
      getStartOfWeek(selectedAnalysisDate).getTime() ===
        getStartOfWeek(today).getTime()
    ) ||
    (
      selectedAnalysisMode === 'month' &&
      selectedAnalysisDate.getFullYear() === today.getFullYear() &&
      selectedAnalysisDate.getMonth() === today.getMonth()
    ) ||
    (
      selectedAnalysisMode === 'year' &&
      selectedAnalysisDate.getFullYear() === today.getFullYear()
    );

  previousPeriodBtn.disabled = selectedAnalysisMode === 'all';
  nextPeriodBtn.disabled = isCurrentPeriod;
}

function moveAnalysisPeriod(direction) {
  if (selectedAnalysisMode === 'all') {
    return;
  }

  const nextDate = new Date(selectedAnalysisDate);

  if (selectedAnalysisMode === 'week') {
    nextDate.setDate(nextDate.getDate() + direction * 7);
  }

  if (selectedAnalysisMode === 'month') {
    nextDate.setMonth(nextDate.getMonth() + direction);
  }

  if (selectedAnalysisMode === 'year') {
    nextDate.setFullYear(nextDate.getFullYear() + direction);
  }

  const today = new Date();

  if (direction > 0 && nextDate > today) {
    return;
  }

  selectedAnalysisDate = nextDate;
  renderMonthlyReport();
}

analysisTabs.forEach(function (tab) {
  tab.addEventListener('click', function () {
    selectedAnalysisMode = tab.dataset.period;

    analysisTabs.forEach(function (item) {
      item.classList.remove('active');
    });

    tab.classList.add('active');
    renderMonthlyReport();
  });
});

previousPeriodBtn.addEventListener('click', function () {
  moveAnalysisPeriod(-1);
});

nextPeriodBtn.addEventListener('click', function () {
  moveAnalysisPeriod(1);
});

if (profileFeedBtn) profileFeedBtn.addEventListener('click', function () {
  openAppPage('profile');
});

backFromProfileFeedBtn.addEventListener('click', function () {
  profileFeedScreen.classList.add('hidden');

  map.getContainer().style.display = 'block';
  controlsSection.style.display = 'flex';
  recordsSection.classList.remove('hidden');
});

if (monthlyReportBtn) monthlyReportBtn.addEventListener('click', function () {
  selectedAnalysisMode = 'week';
  selectedAnalysisDate = new Date();

  analysisTabs.forEach(function (tab) {
    tab.classList.toggle('active', tab.dataset.period === 'week');
  });

  renderMonthlyReport();

  map.getContainer().style.display = 'none';
  controlsSection.style.display = 'none';
  recordsSection.classList.add('hidden');
  recordDetail.classList.add('hidden');
  profileFeedScreen.classList.add('hidden');

  monthlyReportScreen.classList.remove('hidden');
});

recordsAnalysisBtn.addEventListener(
  'click',
  function () {
    monthlyReportBtn.click();
  }
);

backFromMonthlyReportBtn.addEventListener(
  'click',
  function () {
    monthlyReportScreen.classList.add(
      'hidden'
    );

    openAppPage('records');
  }
);
const paceMoodOptions =
  document.querySelectorAll('.pace-mood-option');

paceMoodOptions.forEach(function (button) {
  button.addEventListener('click', function () {
    paceMoodOptions.forEach(function (btn) {
      btn.classList.remove('active');
    });

    button.classList.add('active');

    selectedPaceMood = button.dataset.mood;

    try {
      localStorage.setItem(
        'selectedPaceMood',
        selectedPaceMood
      );
    } catch (error) {
      console.warn(
        'Pace Mood 설정 저장 실패:',
        error
      );
    }

    if (pendingRunTripMoodContext) {
      saveActiveRunTripState();
    }

    console.log(
      '선택된 Pace Mood:',
      selectedPaceMood
    );
  });
});
if (runTripBtn) runTripBtn.addEventListener('click', function () {
  openRunTripPanel();
});

backFromRunTripBtn.addEventListener('click', function () {
  closeRunTripPanel();
});

addWaypointBtn.addEventListener('click', function () {
  addRunTripWaypoint();
});

runTripReturnToggle.addEventListener(
  'change',
  function () {
    syncRunTripReturnDestination();
    renderRunTripMapPreview();
  }
);

useCurrentLocationBtn.addEventListener('click', function () {
  if (!navigator.geolocation) {
    runTripStatus.textContent =
      '이 기기에서는 현재 위치 기능을 사용할 수 없어요.';
    return;
  }

  const previousOrigin = selectedRunTripOrigin;
  const previousInputValue = runTripOriginInput.value;

  isGettingRunTripCurrentLocation = true;

  runTripOriginInput.value = '현재 위치를 확인하고 있어요…';

  hidePlaceSearchResults(runTripOriginSearchResults);
  updateRunTripCreateButton();

  navigator.geolocation.getCurrentPosition(
    async function (position) {
      const latitude =
        position.coords.latitude;

      const longitude =
        position.coords.longitude;

      const reverseGeocodedPlace =
        await reverseGeocodeRunTripOrigin(
          latitude,
          longitude
        );

      selectedRunTripOrigin =
        createRunTripCurrentLocationPlace(
          reverseGeocodedPlace,
          latitude,
          longitude
        );

      runTripOriginInput.value =
        getRunTripSavedOriginName(
          selectedRunTripOrigin
        );

      if (runTripReturnToggle.checked) {
        syncRunTripReturnDestination();
      }

      isGettingRunTripCurrentLocation = false;

      updateRunTripCreateButton();
      renderRunTripMapPreview();

      runTripStatus.textContent =
        reverseGeocodedPlace
          ? `${getRunTripSavedOriginName(selectedRunTripOrigin)}을(를) 출발지로 설정했어요.`
          : '현재 위치를 출발지로 설정했어요.';
    },

    function () {
      selectedRunTripOrigin = previousOrigin;
      runTripOriginInput.value = previousInputValue;

      isGettingRunTripCurrentLocation = false;

      updateRunTripCreateButton();
      renderRunTripMapPreview();

      runTripStatus.textContent =
        '현재 위치를 가져오지 못했어요. 위치 권한을 확인해 주세요.';
    },

    {
      enableHighAccuracy: true,
      timeout: 10000,
      maximumAge: 0
    }
  );
});

createRunTripBtn.addEventListener(
  'click',
  async function () {
    unlockFreeRunTripVoiceGuidance();

    if (isRunTripConfirmed) {
      startRunTripFollowing();
      return;
    }

    const draft = getRunTripDraft();

    if (!draft.origin || !draft.destination) {
      updateRunTripCreateButton();
      return;
    }

    createRunTripBtn.disabled = true;
    createRunTripBtn.textContent = '계산 중';

    if (
  !latestRunTripRouteSummary &&
  !isRunTripRoutePreviewLoading
) {
  await renderRunTripMapPreview();
}

if (
  !latestRunTripRouteSummary &&
  isRunTripRoutePreviewLoading
) {
  createRunTripBtn.disabled = false;
  createRunTripBtn.textContent = '확인';
  return;
}

if (!latestRunTripRouteSummary) {
      createRunTripBtn.disabled = false;
      createRunTripBtn.textContent = '확인';

      alert(
        '실제 보행 경로를 계산하지 못했어요. 장소를 확인한 뒤 다시 시도해 주세요.'
      );

      return;
    }

    showRunTripConfirmedMode();
  }
);
startRunTripFollowBtn.addEventListener(
  'click',
  function () {
    unlockFreeRunTripVoiceGuidance();

    if (isRunTripFollowing) {
      stopRunTripFollowing();
      return;
    }

    startRunTripFollowing();
  }
);
pauseRunTripBtn.addEventListener(
  'click',
  async function () {
    if (!isRunTripFollowing) {
      return;
    }

        if (isRunTripPaused) {
      await requestRunTripHeadingPermission();

      isRunTripPaused = false;
      isRunTripMapFollowing = true;

      setRunTripTopBannerMode('navigation');
      showRunTripNavigationWaitingBanners();

      startRunTripHeadingTracking();

  runTripLastValidPosition = null;
  runTripRecentPositions = [];
  runTripLastGpsTimestamp = null;
  runTripElevationReferenceAltitude = null;
  runTripLastValidAltitude = null;
  runTripRecentAltitudeSamples = [];
  runTripCurrentSmoothedAltitude = null;

  beginNewRunTripRouteSegment();

  startRunTripTimer();
  startRunTripLocationWatch();

  updateRunTripDashboard();
  saveActiveRunTripState();

  return;
}

    isRunTripPaused = true;

    setRunTripTopBannerMode('record');

    stopRunTripHeadingTracking();

    runTripRouteVoiceController.suspend('paused');
    cancelFreeRunTripVoiceGuidance();
    hideRunTripNavigationBanners();

    clearInterval(
      runTripTimerInterval
    );

    runTripTimerInterval = null;

    if (
      runTripFollowWatchId !== null &&
      runTripFollowWatchId !== undefined
    ) {
      navigator.geolocation.clearWatch(
        runTripFollowWatchId
      );
    }

    runTripFollowWatchId = null;

    runTripLastValidPosition = null;
    runTripRecentPositions = [];
    runTripLastGpsTimestamp = null;
    runTripElevationReferenceAltitude = null;
    runTripLastValidAltitude = null;
    runTripRecentAltitudeSamples = [];
    runTripCurrentSmoothedAltitude = null;
    runTripActiveRouteSegment = null;
    runTripActualRouteLine = null;

    updateRunTripDashboard();
    saveActiveRunTripState();
  }
);

runTripDashboardFollowState.addEventListener(
  'click',
  function () {
    if (
      !isRunTripFollowing ||
      isRunTripPaused
    ) {
      return;
    }

    // 과녁을 누르면 현재 위치로 복귀하고 따라가기 재개
    isRunTripMapFollowing = true;

    /*
      Follow가 다시 ON이 된 순간:
      1. 현재 사용자가 보고 있던 줌을 기억
      2. 마지막으로 계산된 스마트폰 heading이 있으면
         즉시 그 방향으로 지도를 다시 맞춘다.
    */
    if (isRunTripMapFollowing) {
      const currentZoom =
        Number(
          freeRunTripMapboxMainMap?.getZoom()
        );

      if (Number.isFinite(currentZoom)) {
        runTripFollowZoomLevel =
          currentZoom;
      }

      if (
        Number.isFinite(
          runTripSmoothedHeadingDegrees
        )
      ) {
        applyRunTripHeadingToMap(
          runTripSmoothedHeadingDegrees
        );
      }
    }

    /*
      Follow ON이고 현재 GPS 위치가 있으면
      현재 위치 중심으로 다시 돌아온다.
    */
    if (
      isRunTripMapFollowing &&
      runTripLastValidPosition
    ) {
      const currentLatLng = [
        runTripLastValidPosition.latitude,
        runTripLastValidPosition.longitude
      ];

      centerRunTripMapOnPosition(
        currentLatLng,
        {
          animate: true
        }
      );

      centerMapboxRunTripMapOnPosition(
        currentLatLng,
        {
          animate: true
        }
      );
    }

    updateRunTripDashboard();
  }
);

map.on(
  'dragstart',
  function () {
    /*
      RunTrip 실행 중 지도 drag/pan은 Follow 상태를 끄지 않는다.
      사용자가 지도를 잠깐 이동해도 다음 GPS 업데이트에서
      현재 위치 중심 추적이 자동으로 이어진다.
      Follow OFF는 사용자가 버튼을 직접 눌렀을 때만 변경한다.
    */
    return;
  }
);
/*
  RunTrip Follow 지도 UX
  - 핀치 줌: Follow ON 유지
  - 핀치가 끝난 줌 레벨을 이후 GPS 추적에서도 유지
  - drag/pan: Follow ON 유지
  - Follow OFF는 사용자가 버튼을 직접 눌렀을 때만 전환
*/
// STEP 5-6-4-B 지도 초기화 실패 시 터치 영역 보호
const runTripMapboxCanvasContainer =
  freeRunTripMapboxMainMap?.getCanvasContainer();

if (runTripMapboxCanvasContainer) {
  runTripMapboxCanvasContainer.addEventListener(
    'touchstart',
    function (event) {
      if (
        !isRunTripFollowing ||
        isRunTripPaused
      ) {
        return;
      }

      if (
        event.touches &&
        event.touches.length >= 2
      ) {
        runTripMapPinchZoomActive = true;

        if (
          runTripMapPinchZoomReleaseTimer !== null
        ) {
          clearTimeout(
            runTripMapPinchZoomReleaseTimer
          );

          runTripMapPinchZoomReleaseTimer =
            null;
        }
      }
    },
    {
      passive: true
    }
  );

  runTripMapboxCanvasContainer.addEventListener(
    'touchend',
    function (event) {
      if (
        !runTripMapPinchZoomActive
      ) {
        return;
      }

      if (
        event.touches &&
        event.touches.length >= 2
      ) {
        return;
      }

      if (
        runTripMapPinchZoomReleaseTimer !== null
      ) {
        clearTimeout(
          runTripMapPinchZoomReleaseTimer
        );
      }

      runTripMapPinchZoomReleaseTimer =
        setTimeout(
          function () {
            runTripMapPinchZoomActive =
              false;

            runTripMapPinchZoomReleaseTimer =
              null;
          },
          180
        );
    },
    {
      passive: true
    }
  );

  runTripMapboxCanvasContainer.addEventListener(
    'touchcancel',
    function () {
      runTripMapPinchZoomActive = false;

      if (
        runTripMapPinchZoomReleaseTimer !== null
      ) {
        clearTimeout(
          runTripMapPinchZoomReleaseTimer
        );

        runTripMapPinchZoomReleaseTimer =
          null;
      }
    },
    {
      passive: true
    }
  );
}

freeRunTripMapboxMainMap?.on(
  'zoomend',
  function () {
        refreshMapboxRunTripRoundedDisplay();
    if (
      !isRunTripFollowing ||
      isRunTripPaused ||
      !isRunTripMapFollowing
    ) {
      return;
    }

    const currentZoom =
      Number(
        freeRunTripMapboxMainMap.getZoom()
      );

    if (Number.isFinite(currentZoom)) {
      runTripFollowZoomLevel =
        currentZoom;
    }
  }
);

freeRunTripMapboxMainMap?.on(
  'dragstart',
  function () {
    /*
      RunTrip 실행 중 drag/pan도 Follow ON을 유지한다.
      사용자가 지도를 움직인 뒤 별도 버튼을 누르지 않아도
      다음 GPS 업데이트에서 현재 위치 마커 중심으로 자동 복귀한다.

      Follow OFF는 runTripDashboardFollowState 버튼을
      사용자가 직접 눌렀을 때만 변경한다.
    */
    return;
  }
);

endRunTripBtn.addEventListener(
  'click',
  function () {
    if (
      !isRunTripFollowing ||
      !runTripStartTime ||
      pendingRunTripMoodContext ||
      isRunTripCompletionInProgress
    ) {
      return;
    }

    const shouldEnd = window.confirm(
      '현재 RUNTRIP을 종료할까요?'
    );

    if (!shouldEnd) {
      return;
    }

    requestRunTripPaceMood({
      arrived: false
    });
  }
);
updateRunTripCreateButton();
updateRunTripWaypointControls();
connectExistingRunTripRouteOrderButtons();
/* ========================================
   FreeRunTrip 앱 페이지 전환 V2
======================================== */

const homeScreen = document.getElementById(
  'homeScreen'
);

const appBottomNavigation = document.getElementById(
  'appBottomNavigation'
);

const appNavButtons = document.querySelectorAll(
  '.app-nav-button'
);

let currentAppPage = 'home';
if (freeRunTripMapboxMainMap) {
  freeRunTripMapboxMainMap?.on(
    'click',
    function (event) {

      const canShowPlaceInformation =
        !isRunning &&
        !isRunTripFollowing &&
        runTripSearchScreen.classList.contains(
          'hidden'
        ) &&
        (
          currentAppPage === 'running' ||
          currentAppPage === 'runtrip'
        );

      if (!canShowPlaceInformation) {
        hideRunTripMapPlaceSheet();
        return;
      }

      const place =
        getRunTripPlaceFromMapClick(
          freeRunTripMapboxMainMap,
          event
        );

      if (!place) {
        hideRunTripMapPlaceSheet();
        return;
      }

      showRunTripMapPlaceSheet(place);
      loadRunTripMapPlaceDetails(place);
    }
  );
}

function hideAllMainAppScreens() {
  homeScreen.classList.add('hidden');

  map.getContainer().style.display =
    'none';

  const mapboxMainContainer =
     document.getElementById('mapboxMainMap');

  if (mapboxMainContainer) {
    mapboxMainContainer.style.display =
      'none';
  }

    controlsSection.style.display =
    'none';

  recordsSection.classList.add(
    'hidden'
  );

  recordDetail.classList.add(
    'hidden'
  );

  profileFeedScreen.classList.add(
    'hidden'
  );

  monthlyReportScreen.classList.add(
    'hidden'
  );

  runTripPanel.classList.add(
    'hidden'
  );

  runTripSearchScreen.classList.add(
    'hidden'
  );
}

function updateBottomNavigationActiveState(
  pageName
) {
  appNavButtons.forEach(function (button) {
    const isActive =
      button.dataset.pageTarget ===
      pageName;

    button.classList.toggle(
      'active',
      isActive
    );
  });
}

/* 홈은 현재 정적인 샘플 콘텐츠 피드이므로
   별도의 개인 기록 렌더링을 하지 않는다. */
function renderHomeScreen() {
  return;
}

function showBottomNavigation() {
  appBottomNavigation.classList.remove(
    'hidden'
  );
}

function hideBottomNavigation() {
  appBottomNavigation.classList.add(
    'hidden'
  );
}

function openAppPage(pageName) {
  /* 실제 러닝 또는 RunTrip 실행 중에는
     다른 탭으로 이동하지 않는다. */
    if (
    isRunning ||
    isRunTripFollowing
  ) {
    return;
  }

  hideRunTripMapPlaceSheet();

  // STEP 5-7-3-F-3 첫 프로필 격자가 준비될 때까지 홈 유지
  const grid = document.getElementById(
    'profileRecentRuns'
  );

  const waitForGrid =
    pageName === 'profile' &&
    currentAppPage === 'home' &&
    !homeScreen.classList.contains('hidden') &&
    grid &&
    !grid.firstElementChild &&
    frtRecordsState.ready &&
    frtRecordsState.owner &&
    frtRecordsState.owner !== 'guest';

  hideAllMainAppScreens();

  currentAppPage = pageName;

  if (waitForGrid) {
    const previousDisplay =
      profileFeedScreen.style.display;

    const epoch = frtRecordsState.epoch;

    homeScreen.inert = true;
    homeScreen.classList.remove('hidden');

    profileFeedScreen.style.display = 'none';

    const finish = () => {
      watch.disconnect();
      clearTimeout(timer);

      homeScreen.inert = false;

      if (currentAppPage !== 'home') {
        homeScreen.classList.add('hidden');
      }

      profileFeedScreen.style.display =
        previousDisplay;
    };

    const watch = new MutationObserver(() => {
      if (
        grid.firstElementChild ||
        currentAppPage !== 'profile' ||
        epoch !== frtRecordsState.epoch ||
        profileFeedScreen.classList.contains(
          'hidden'
        ) ||
        profileFeedScreen.classList.contains(
          'frt-viewing-public-profile'
        )
      ) {
        finish();
      }
    });

    watch.observe(grid, {
      childList: true
    });

    watch.observe(profileFeedScreen, {
      attributes: true,
      attributeFilter: ['class']
    });

    // 사진이 준비되면 즉시 전환
    // 최대 대기 시간 500ms
    const timer = setTimeout(finish, 500);
  }

  updateBottomNavigationActiveState(
    pageName
  );

  /* 일반 앱 페이지에서는 하단 메뉴 유지 */
  showBottomNavigation();

  if (pageName === 'home') {
    clearRunTripVisualState();
    renderHomeScreen();

    homeScreen.classList.remove(
      'hidden'
    );

    window.scrollTo({
      top: 0,
      behavior: 'auto'
    });

    return;
  }

  if (pageName === 'running') {
  // STEP A-22-6-8-12
  // 러닝 진입 시 지도 스타일 즉시 로딩
  frtStartMainStyle();

  /* RunTrip에서 사용한 예정 경로·마커가
     일반 러닝 지도에 남지 않도록 탭 진입 시 정리한다. */
  clearRunTripVisualState();

  map.getContainer().style.display =
    'none';

  const mapboxMainContainer =
    document.getElementById(
      'mapboxMainMap'
    );

  if (mapboxMainContainer) {
    mapboxMainContainer.style.display =
      'block';
  }

  controlsSection.style.display =
    'flex';

  recordsSection.classList.add(
    'hidden'
  );

  if (freeRunTripMapboxMainMap) {
    requestAnimationFrame(function () {
      freeRunTripMapboxMainMap.resize();
    });
  }

  return;
}

  if (pageName === 'runtrip') {
    /* RunTrip 생성·준비 화면에서도
       하단 메뉴를 계속 표시한다. */
    openRunTripPanel();

    showBottomNavigation();

    return;
  }

  if (pageName === 'records') {
    renderRunRecords();

    recordsSection.classList.remove(
      'hidden'
    );

    return;
  }

    if (pageName === 'profile') {
    renderRecordProfileFeed();

    profileFeedScreen.classList.remove(
      'hidden'
    );
  }
}

appNavButtons.forEach(function (button) {
  button.addEventListener(
    'click',
    function () {
      const targetPage =
        button.dataset.pageTarget;

      if (!targetPage) {
        return;
      }

      openAppPage(targetPage);
    }
  );
});

/* 일반 러닝을 실제로 시작하면
   하단 메뉴를 숨긴다. */
startBtn.addEventListener(
  'click',
  function () {
    if (isRunning) {
      hideBottomNavigation();
    }
  }
);

/* 일반 러닝 저장 완료 후에는
   방금 저장한 기록 상세 화면을 바로 연다.
   화면 전환은 주 저장 처리에서 담당한다. */

/* RunTrip 취소 시 홈으로 이동 */
backFromRunTripBtn.addEventListener(
  'click',
  function () {
    setTimeout(function () {
      openAppPage('home');
    }, 0);
  }
);

/* 기존 프로필 뒤로가기는 홈으로 연결 */
backFromProfileFeedBtn.addEventListener(
  'click',
  function () {
    setTimeout(function () {
      openAppPage('home');
    }, 0);
  }
);

/* 기록 상세에서 목록으로 돌아가면
   기록 탭과 하단 메뉴를 유지한다. */

/* 첫 앱 화면 및 RunTrip 복구 감지 */
function initializeAppWithRunTripRecovery() {
  const savedRunTripState =
    loadActiveRunTripState();

  if (!savedRunTripState) {
    openAppPage('home');
    return;
  }

  // STEP A-22-6-8-12
  // 진행 중인 RunTrip 기록이 있으면 지도 즉시 로딩
  frtStartMainStyle();

  const shouldResume =
    window.confirm(
      [
        '진행 중이던 RUNTRIP 기록이 있습니다.',
        '',
        `저장된 경과 시간: ${
          formatRunTripTimer(
            savedRunTripState
              .elapsedSeconds
          )
        }`,
        '',
        '확인을 누르면 이어서 진행합니다.',
        '취소를 누르면 기록 삭제 여부를 확인합니다.'
      ].join('\n')
    );

  if (shouldResume) {
    const restored =
      restoreActiveRunTripState(
        savedRunTripState
      );

    if (restored) {
      return;
    }

    clearActiveRunTripState();

    alert(
      '저장된 RUNTRIP 정보를 복구하지 못해 임시 기록을 삭제했어요.'
    );

    openAppPage('home');
    return;
  }

  const shouldDelete =
    window.confirm(
      [
        '진행 중이던 RUNTRIP 기록을 삭제할까요?',
        '',
        '삭제하면 저장된 시간, 거리, 실제 이동 경로를 복구할 수 없습니다.'
      ].join('\n')
    );

  if (shouldDelete) {
    clearActiveRunTripState();

    openAppPage('home');

    return;
  }

  /*
    삭제를 취소한 경우에는
    복구 데이터를 유지한 채 홈 화면을 연다.
    다음 새로고침 때 다시 복구 여부를 선택할 수 있다.
  */
  openAppPage('home');
}

openAppPage('home');
/* FreeRunTrip 이메일 회원가입·로그인 */
(function initializeFreeRunTripAuth() {
  'use strict';

  const client = window.freeRunTripSupabase;
  const el = (id) => document.getElementById(id);
  const dialog = el('frtAccountDialog');

  if (!dialog) return;

  const title = el('frtAuthTitle');
  const status = el('frtAuthStatus');
  const form = el('frtAuthForm');
  const email = el('frtAuthEmail');
  const password = el('frtAuthPassword');
  const confirm = el('frtAuthConfirm');
  const handleInput = el('frtHandleInput');
  const closeButton = el('frtAuthClose');
  const logout = el('frtAuthLogout');
  const entry = el('frtAccountOpen');
  const profileName = el('frtProfileName');

  const panels = {
    login: form,
    account: el('frtAuthAccount'),
    welcome: el('frtAuthWelcome'),
    handle: el('frtHandleForm'),
    ready: el('frtAuthReady'),
    delete: el('frtDeleteForm'),
    deleted: el('frtDeleteDone'),
    forgot: el('frtForgotForm'),
    reset: el('frtResetForm'),
    resetDone: el('frtResetDone')
  };

  let user = null;
  let username = null;
  let profileLoaded = false;
  let signupMode = false;
  let editingHandle = false;
  let busy = false;
  let initialized = false;
  let revision = 0;
  let view = 'login';
  let retryAction = null;
  let recoveryUserId = null;
  let googleDeleteVerifiedUserId = null;
  const googleDeleteStorageKey = 'frt-google-delete-pending-v1';
  let returnPending = Boolean(
    window.freeRunTripAuthReturn?.kind
  );

  function message(text, error = false) {
    status.textContent = text;
    status.dataset.error = String(error);
    status.hidden = !text;
  }

    function showDialog() {
    const profileScreen =
      document.getElementById('profileFeedScreen');

    if (profileScreen?.classList.contains('hidden')) {
      openAppPage('profile');
    }

    if (profileScreen?.classList.contains('hidden')) {
      return;
    }

    dialog.hidden = false;
    dialog.setAttribute('open', '');
    document.body.classList.add('frt-settings-page-open');
    title.focus();
  }

  function closeDialog() {
    if (!dialog.hasAttribute('open')) return;

    dialog.hidden = true;
    dialog.removeAttribute('open');
    document.body.classList.remove('frt-settings-page-open');

    // 기존 비밀번호 초기화 등 닫기 처리를 유지한다.
    dialog.dispatchEvent(new Event('close'));

    if (
      !document
        .getElementById('profileFeedScreen')
        ?.classList.contains('hidden')
    ) {
      entry.focus({ preventScroll: true });
    }
  }

  window.frtCloseAccountPage = function (force = false) {
    if (!dialog.hasAttribute('open')) return false;

    // 인증·저장 처리 중에는 뒤로가기로 화면을 닫지 않는다.
    if (!force && (busy || mandatory())) return true;

    closeDialog();
    return true;
  };

  function setBusy(value) {
    busy = value;
    dialog.setAttribute('aria-busy', String(value));

    dialog.querySelectorAll('button').forEach((button) => {
      button.disabled = value;
    });

    dialog.querySelectorAll('input').forEach((input) => {
      input.readOnly = value;
    });
  }

  function mandatory() {
    return (
      view === 'welcome' ||
      view === 'ready' ||
      view === 'loading' ||
      (view === 'handle' && !editingHandle)
    );
  }

  function showView(
    next,
    heading,
    text = '',
    error = false,
    open = true
  ) {
    view = next;

    Object.entries(panels).forEach(([key, panel]) => {
      panel.hidden = key !== next;
    });

    title.textContent = heading;
    message(text, error);
    closeButton.hidden = mandatory();

    el('frtAuthRetry').hidden =
      next !== 'error' || !retryAction;

    el('frtAuthErrorContinue').hidden =
      next !== 'return-error';

    logout.hidden = !user || next === 'loading' || next === 'deleted';

    if (open) showDialog();
  }

    function hasGoogleIdentity(account) {
    return (
      Array.isArray(account?.identities) &&
      account.identities.some(
        (identity) => identity.provider === 'google'
      )
    );
  }

  function clearGoogleDeleteState() {
    googleDeleteVerifiedUserId = null;

    try {
      sessionStorage.removeItem(googleDeleteStorageKey);
    } catch {
      // 저장소 접근 실패 시에도 메모리의 인증 상태는 초기화한다.
    }
  }

  function showDelete(verified = false) {
    const google = hasGoogleIdentity(user);

    const ready =
      google &&
      verified &&
      googleDeleteVerifiedUserId === user?.id;

    const input = el('frtDeletePassword');

    panels.delete.reset();

    input.required = !google;
    input.disabled = google;

    el('frtDeletePasswordWrap').hidden = google;
    el('frtDeleteGoogleNote').hidden = !google;
    el('frtDeleteGoogleVerify').hidden = !google || ready;
    el('frtDeleteSubmit').hidden = google && !ready;
    el('frtDeleteSubmit').textContent = google
      ? '삭제 여부 확인'
      : '비밀번호 확인';

    showView(
      'delete',
      '회원 탈퇴',
      '삭제할 계정: ' + user.email +
        (
          ready
            ? '\n본인 확인이 완료됐어요. 다음 단계에서 삭제 여부를 최종 확인합니다.'
            : ''
        )
    );

    if (google && !ready) {
      el('frtDeleteGoogleVerify').focus();
    } else if (ready) {
      el('frtDeleteSubmit').focus();
    } else {
      input.focus();
    }
  }

  async function deleteApi(payload, session) {
    if (
      window.location.origin !==
      'https://freeruntrip.vercel.app'
    ) {
      throw new Error(
        '회원 탈퇴는 freeruntrip.vercel.app에서 진행해 주세요.'
      );
    }

    const response = await fetch('/api/delete-account', {
      method: 'POST',
      credentials: 'same-origin',
      headers: {
        'Content-Type': 'application/json',
        ...(
          session?.access_token
            ? {
                Authorization:
                  `Bearer ${session.access_token}`
              }
            : {}
        )
      },
      body: JSON.stringify(payload)
    });

    const result = await response.json().catch(() => null);

    if (!response.ok || !result) {
      throw new Error(
        result?.error ||
        '처리 결과를 확인하지 못했어요. 다시 로그인하여 계정 상태를 확인해 주세요.'
      );
    }

    return result;
  }
  function renderIdentity() {
    const accountButtonLabel = user
      ? '계정 설정'
      : '로그인 / 회원가입';

    entry.setAttribute('aria-label', accountButtonLabel);
    entry.title = accountButtonLabel;

    el('frtAuthAccountEmail').textContent =
      user?.email || '';

    el('frtAccountHandle').textContent =
      username ? '@' + username : '';

    profileName.textContent = user
      ? (username ? username : '회원')
      : '게스트';
  }

  function updateMode() {
    el('frtAuthSubmit').textContent =
      signupMode ? '회원가입' : '로그인';

    el('frtAuthSwitch').textContent = signupMode
      ? '이미 계정이 있다면 로그인'
      : '처음이라면 회원가입';

    const googleButton = el('frtGoogleSignup');

    if (googleButton) {
      googleButton.textContent = signupMode
        ? 'Google계정으로 가입하기'
        : 'Google계정으로 로그인하기';
    }
    password.autocomplete = signupMode
      ? 'new-password'
      : 'current-password';

    password.minLength = signupMode ? 8 : 1;
    el('frtAuthConfirmWrap').hidden = !signupMode;
    confirm.disabled = !signupMode;
    confirm.required = signupMode;
    el('frtForgotOpen').hidden = signupMode;
    el('frtRememberWrap').hidden = signupMode;

    password.value = '';
    confirm.value = '';
    confirm.setCustomValidity('');
  }

  function showLogin(
    text = '이메일과 비밀번호로 로그인해 주세요.',
    open = true
  ) {
    signupMode = false;
    updateMode();
    showView('login', '로그인', text, false, open);
  }

  function showAccount(text = '') {
    renderIdentity();
    showView('account', '설정', text);
  }

  function showHandle(edit = false) {
    editingHandle = edit;
    handleInput.value = username || '';
    handleInput.setCustomValidity('');

    el('frtHandleCancel').hidden = !edit;
    el('frtHandleSave').textContent =
      edit ? '변경 저장' : '아이디 저장';

    showView(
      'handle',
      edit ? '아이디 변경' : '아이디 만들기'
    );

    handleInput.focus();
  }

  function errorMessage(error) {
    const messages = {
      invalid_credentials:
        '이메일 또는 비밀번호를 확인해 주세요.',
      email_not_confirmed:
        '이메일의 인증 링크를 먼저 눌러 주세요.',
      user_already_exists:
        '이미 가입된 이메일입니다. 로그인해 주세요.',
      weak_password:
        '비밀번호는 8자 이상으로 설정해 주세요.',
      over_email_send_rate_limit:
        '이메일 발송 한도에 도달했어요. 잠시 후 다시 시도해 주세요.',
      over_request_rate_limit:
        '요청이 너무 많아요. 잠시 후 다시 시도해 주세요.',
      email_address_not_authorized:
        '현재 이메일 발송 설정에서 허용되지 않은 주소입니다.',
      signup_disabled:
        '현재 회원가입을 사용할 수 없어요.',
      '23505':
        '이미 사용 중인 아이디예요. 다른 아이디를 입력해 주세요.',
      '23514':
        '아이디는 영문 소문자·숫자·밑줄(_)로 3~20자여야 해요.',
      '42501':
        '아이디를 저장할 권한을 확인하지 못했어요. 다시 로그인해 주세요.'
    };

    return messages[error?.code] ||
      '요청을 완료하지 못했어요. 연결 상태를 확인하고 다시 시도해 주세요.';
  }

  async function syncSession(session, openAccount = false) {
    const request = ++revision;
    const nextUser = session?.user || null;

        // STEP 6-5-31-8B-2 계정 기록 전환 완료 대기
    await frtSwitchRecordAccount(nextUser);

    if (
      request !== revision ||
      frtRecordsState.owner !==
        (nextUser?.id || 'guest')
    ) {
      return null;
    }

    if (user?.id !== nextUser?.id) {
      username = null;
      profileLoaded = false;
    }

    user = nextUser;
    renderIdentity();

        // STEP 6-5-31-9 계정 기록 로딩 실패 보호
    if (user && !frtRecordsState.ready) {
      retryAction = () => window.location.reload();

      showView(
        'error',
        '기록을 불러오지 못했어요',
        '다시 시도하면 페이지를 새로고침해요.',
        true
      );

      return null;
    }

    if (!user) {
      username = null;
      profileLoaded = false;
      editingHandle = false;
      renderIdentity();

      recoveryUserId = null;

      if (view !== 'deleted' && view !== 'resetDone') {
        showLogin(undefined, dialog.hasAttribute('open') || openAccount);
      }

      return null;
    }

    if (profileLoaded) {
      if (!username) showHandle();
      else if (openAccount) showAccount();
      return username;
    }

    const userId = user.id;

    // STEP 6-8-2-10-7-A-3
    // 자동 로그인 확인 시 현재 화면 유지
    // 사용자가 계정 화면을 직접 열었을 때만 표시
    showView(
      'loading',
      '계정 확인 중',
      '아이디를 확인하고 있어요.',
      false,
      openAccount || dialog.hasAttribute('open')
    );

    try {
      const { data, error } = await client
        .from('frt_profiles')
        .select('username')
        .eq('id', userId)
        .maybeSingle();

      if (request !== revision) return null;
      if (error) throw error;

      username = data?.username || null;
      profileLoaded = true;
      renderIdentity();

      if (!username) showHandle();
      else if (openAccount) showAccount();
      else closeDialog();

      return username;
    } catch (error) {
      if (request !== revision) return null;

      retryAction = () => syncSession({ user }, openAccount);

      showView(
        'error',
        '아이디를 불러오지 못했어요',
        errorMessage(error),
        true
      );

      return null;
    }
  }

  function cleanAuthUrl() {
    const url = new URL(window.location.href);

    const names = [
      'access_token',
      'refresh_token',
      'expires_at',
      'expires_in',
      'token_type',
      'type',
      'error',
      'error_code',
      'error_description',
      'provider_token',
      'provider_refresh_token',
    ];

    const hash = new URLSearchParams(url.hash.slice(1));

    const hasAuthHash = names.some((name) => hash.has(name));

    names.forEach((name) => {
      hash.delete(name);
      url.searchParams.delete(name);
    });

        if (
            ['recovery', 'google', 'google-delete'].includes(
        url.searchParams.get('auth')
      )
    ) {
      url.searchParams.delete('auth');
    }

    // 일반 앱 내부 앵커는 유지한다.
    if (hasAuthHash) {
      url.hash = hash.toString();
    }

    window.history.replaceState(
      window.history.state,
      '',
      url.pathname + url.search + url.hash
    );
  }

  async function bootstrap() {
    if (!client) {
      retryAction = () => window.location.reload();

      showView(
        'error',
        '로그인을 불러오지 못했어요',
        '페이지를 새로고침해 주세요.',
        true
      );

      return;
    }

    setBusy(true);

    try {
      const { data, error } = await client.auth.getSession();

      if (error) throw error;

      const session = data.session;

            // STEP 6-5-31-8B-2 최초 계정 기록 로딩 대기
      await frtSwitchRecordAccount(session?.user);

      if (
        !frtRecordsState.ready ||
        frtRecordsState.owner !==
          (session?.user?.id || 'guest')
      ) {
        retryAction = bootstrap;

        showView(
          'error',
          '기록을 불러오지 못했어요',
          '다시 시도해 주세요.',
          true
        );

        return;
      }

      const authReturn = window.freeRunTripAuthReturn;
            if (
        returnPending &&
        ['google-delete', 'google-delete-error'].includes(
          authReturn?.kind
        )
      ) {
        let pending = null;

        try {
          pending = JSON.parse(
            sessionStorage.getItem(
              googleDeleteStorageKey
            ) || 'null'
          );
        } catch {
          // 확인 정보를 읽지 못하면 탈퇴를 진행하지 않는다.
        }

        cleanAuthUrl();
        window.freeRunTripAuthReturn = null;
        returnPending = false;
        clearGoogleDeleteState();

        user = session?.user || null;
        username = null;
        profileLoaded = false;
        renderIdentity();

        try {
          if (
            authReturn.kind !== 'google-delete' ||
            !authReturn.accessToken ||
            authReturn.accessToken !== session?.access_token ||
            !pending?.userId ||
            pending.userId !== user?.id
          ) {
            throw new Error(
              'Google 본인 확인이 취소되었거나 계정이 달라요. 탈퇴할 원래 계정으로 다시 로그인해 주세요.'
            );
          }

          const result = await deleteApi(
            { action: 'verify-google' },
            session
          );

          if (
            result.verified !== true ||
            result.userId !== pending.userId
          ) {
            throw new Error(
              '본인 확인에 실패했어요. 처음 선택한 계정으로 다시 진행해 주세요.'
            );
          }

          googleDeleteVerifiedUserId = result.userId;

          // 인증 후 자동 삭제하지 않고 최종 확인 화면을 연다.
          showDelete(true);
        } catch (error) {
          if (user) {
            showAccount();
          } else {
            showLogin();
          }

          message(
            error.message ||
            'Google 본인 확인을 완료하지 못했어요.',
            true
          );
        }

        initialized = true;
        return;
      }
            if (
        returnPending &&
        (
          authReturn?.kind === 'google' ||
          authReturn?.kind === 'google-error'
        )
      ) {
        let verified = false;

        if (
          authReturn.kind === 'google' &&
          authReturn.accessToken &&
          session?.access_token === authReturn.accessToken
        ) {
          const result = await client.auth.getUser(
            authReturn.accessToken
          );

          verified =
            !result.error &&
            Boolean(result.data.user) &&
            result.data.user.id === session.user.id;
        }

        cleanAuthUrl();
        window.freeRunTripAuthReturn = null;
        returnPending = false;

        if (verified) {
          const saved = await syncSession(session);

          if (saved && typeof openAppPage === 'function') {
            openAppPage('home');
          }
        } else {
          await syncSession(session);

          if (!session) {
            showLogin();
          }

          message(
            'Google 인증이 취소되었거나 완료되지 않았어요. 다시 시도해 주세요.',
            true
          );
        }

        initialized = true;
        return;
      }

            if (
        returnPending &&
        (
          authReturn?.kind === 'recovery' ||
          authReturn?.kind === 'recovery-error'
        )
      ) {
        let verifiedUser = null;

        if (
          authReturn.kind === 'recovery' &&
          authReturn.accessToken &&
          session?.access_token === authReturn.accessToken
        ) {
          const result = await client.auth.getUser(
            authReturn.accessToken
          );

          if (
            !result.error &&
            result.data.user?.id === session.user.id
          ) {
            verifiedUser = result.data.user;
          }
        }

        user = session?.user || null;
        username = null;
        profileLoaded = false;
        recoveryUserId = verifiedUser?.id || null;
        renderIdentity();

        cleanAuthUrl();
        window.freeRunTripAuthReturn = null;
        returnPending = false;
        initialized = true;

        if (verifiedUser) {
          panels.reset.reset();
          el('frtResetConfirm').setCustomValidity('');

          showView(
            'reset',
            '새 비밀번호 설정',
            '8자 이상의 새 비밀번호를 입력해 주세요.'
          );
        } else {
          showForgot(
            '재설정 링크가 만료되었거나 이미 사용됐어요. 이메일을 입력해 새 링크를 받아 주세요.',
            true
          );
        }

        return;
      }
      if (returnPending) {
        let verified = false;

        if (
          authReturn?.kind === 'signup' &&
          authReturn.accessToken &&
          session?.access_token === authReturn.accessToken
        ) {
          const result = await client.auth.getUser(
            authReturn.accessToken
          );

          verified =
            !result.error &&
            Boolean(result.data.user?.email_confirmed_at) &&
            result.data.user.id === session.user.id;
        }

        user = session?.user || null;
        username = null;
        profileLoaded = false;
        renderIdentity();

        if (verified) {
          showView(
            'welcome',
            '이메일 인증이 완료되었어요.'
          );
        } else {
          showView(
            'return-error',
            '이메일 인증을 확인하지 못했어요',
            '인증 링크가 만료되었거나 이미 사용됐을 수 있어요. 인증을 마쳤다면 계정 화면에서 로그인해 주세요.',
            true
          );
        }

        cleanAuthUrl();
        window.freeRunTripAuthReturn = null;
        returnPending = false;
      } else {
        await syncSession(session);
      }

      initialized = true;
    } catch (error) {
      retryAction = bootstrap;

      showView(
        'error',
        '계정을 확인하지 못했어요',
        errorMessage(error),
        true
      );
    } finally {
      setBusy(false);
    }
  }

  entry.addEventListener('click', async () => {
    if (busy) return;

    if (!initialized) {
      await bootstrap();
      return;
    }

    if (!user) {
      showLogin();
      return;
    }

    setBusy(true);

    try {
      await syncSession({ user }, true);
    } finally {
      setBusy(false);
    }
  });

  closeButton.addEventListener('click', () => {
    if (!busy && !mandatory()) closeDialog();
  });

  dialog.addEventListener('cancel', (event) => {
    if (busy || mandatory()) event.preventDefault();
  });

    dialog.addEventListener('close', () => {
    clearGoogleDeleteState();
    password.value = '';
    confirm.value = '';
    el('frtDeletePassword').value = '';
    el('frtResetPassword').value = '';
    el('frtResetConfirm').value = '';
    el('frtResetConfirm').setCustomValidity('');

    if (view === 'deleted') {
      view = 'login';
    }
  });

  el('frtAuthSwitch').addEventListener('click', () => {
    if (busy) return;

    signupMode = !signupMode;
    updateMode();

    title.textContent = signupMode ? '회원가입' : '로그인';

    message(
      signupMode
        ? '이메일과 8자 이상의 비밀번호를 입력해 주세요.'
        : '이메일과 비밀번호를 입력해 주세요.'
    );
  });

  [password, confirm].forEach((input) => {
    input.addEventListener('input', () => {
      confirm.setCustomValidity('');
    });
  });

    el('frtGoogleSignup')?.addEventListener('click', async () => {
    if (busy) return;

    if (!client) {
      message(
        '로그인을 불러오지 못했어요. 페이지를 새로고침해 주세요.',
        true
      );
      return;
    }

    setBusy(true);
    message('Google 계정 선택 화면으로 이동하고 있어요.');

    try {
      await window.freeRunTripSetRememberLogin(
        signupMode || el('frtRememberLogin').checked
      );

      const { data, error } = await client.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: 'https://freeruntrip.vercel.app/?auth=google',
          queryParams: {
            prompt: 'select_account'
          },
          skipBrowserRedirect: true
        }
      });

      if (error) throw error;

      if (!data?.url) {
        throw new Error('Google 인증 주소를 받지 못했어요.');
      }

      window.location.assign(data.url);
    } catch (error) {
      setBusy(false);
      message(
        'Google 가입·로그인을 시작하지 못했어요. 잠시 후 다시 시도해 주세요.',
        true
      );
    }
  });
  form.addEventListener('submit', async (event) => {
    event.preventDefault();

    if (busy || !client) return;

    email.value = email.value.trim();

    if (!form.reportValidity()) return;

    if (signupMode && password.value !== confirm.value) {
      confirm.setCustomValidity('비밀번호가 일치하지 않습니다.');
      confirm.reportValidity();
      return;
    }

    const isSignup = signupMode;

    const credentials = {
      email: email.value,
      password: password.value
    };

    const request = revision;

    setBusy(true);
    message(isSignup ? '가입 요청 중이에요.' : '로그인 중이에요.');

    try {
      await window.freeRunTripSetRememberLogin(
        isSignup || el('frtRememberLogin').checked
      );

      const redirectUrl = 'https://freeruntrip.vercel.app/';

      const result = isSignup
        ? await client.auth.signUp({
            ...credentials,
            options: {
              emailRedirectTo: redirectUrl
            }
          })
        : await client.auth.signInWithPassword(credentials);

      if (request !== revision) return;
      if (result.error) throw result.error;

      password.value = '';
      confirm.value = '';

      if (result.data.session) {
        const saved = await syncSession(result.data.session);

        if (saved && typeof openAppPage === 'function') {
          openAppPage('home');
        }
      } else if (isSignup) {
        showLogin();

        message(
          '가입 요청을 처리했어요. 새로 가입한 이메일의 인증 링크를 확인해 주세요. 이미 가입했다면 로그인해 주세요.'
        );
      }
    } catch (error) {
      message(errorMessage(error), true);
    } finally {
      setBusy(false);
    }
  });

  async function continueToProfile() {
    if (busy) return;

    setBusy(true);

    try {
      const saved = await syncSession({ user });

      if (saved) {
        el('frtReadyHandle').textContent = '@' + saved;
        showView('ready', '준비가 끝났어요.');
      }
    } finally {
      setBusy(false);
    }
  }

  el('frtWelcomeNext').addEventListener(
    'click',
    continueToProfile
  );

  el('frtAuthErrorContinue').addEventListener(
    'click',
    async () => {
      if (busy) return;

      setBusy(true);

      try {
        await syncSession({ user }, true);
      } finally {
        setBusy(false);
      }
    }
  );

  el('frtHandleEdit').addEventListener('click', () => {
    if (!busy) showHandle(true);
  });

  el('frtHandleCancel').addEventListener('click', () => {
    if (!busy) showAccount();
  });

  handleInput.addEventListener('input', () => {
    handleInput.setCustomValidity('');
  });

  panels.handle.addEventListener('submit', async (event) => {
    event.preventDefault();

    if (busy || !user) return;

    handleInput.value = handleInput.value.trim().toLowerCase();

    handleInput.setCustomValidity(
      /^[a-z0-9_]{3,15}$/.test(handleInput.value)
        ? ''
        : '영문 소문자·숫자·밑줄(_)로 3~15자를 입력해 주세요.'
    );

    if (!panels.handle.reportValidity()) return;

    const requestedName = handleInput.value;
    const request = revision;
    const userId = user.id;

    setBusy(true);
    message('아이디를 저장하고 있어요.');

    try {
      // DB의 UNIQUE 제약으로 동시 요청의 중복도 막는다.
      const operation = username
        ? client
            .from('frt_profiles')
            .update({ username: requestedName })
            .eq('id', userId)
        : client
            .from('frt_profiles')
            .insert({
              id: userId,
              username: requestedName
            });

      let { data, error } = await operation
        .select('username')
        .single();

      if (request !== revision || user?.id !== userId) return;

      // 저장은 성공했지만 응답을 받지 못했던 경우를 복구한다.
      if (error?.code === '23505' && !username) {
        const existing = await client
          .from('frt_profiles')
          .select('username')
          .eq('id', userId)
          .maybeSingle();

        if (request !== revision || user?.id !== userId) return;

        if (
          !existing.error &&
          existing.data?.username === requestedName
        ) {
          data = existing.data;
          error = null;
        } else if (
          !existing.error &&
          existing.data?.username
        ) {
          username = existing.data.username;
          profileLoaded = true;
          renderIdentity();
          showHandle(true);

          message(
            '이미 저장된 아이디를 불러왔어요. 변경할 아이디를 입력해 주세요.'
          );

          return;
        }
      }

      if (error) throw error;

      username = data.username;
      profileLoaded = true;
      renderIdentity();

      if (editingHandle) {
        showAccount('아이디를 변경했어요.');
      } else {
        el('frtReadyHandle').textContent = '@' + username;
        showView('ready', '회원가입이 완료되었어요.');
      }
    } catch (error) {
      if (request === revision) {
        message(errorMessage(error), true);
      }
    } finally {
      setBusy(false);
    }
  });

  el('frtStart').addEventListener('click', () => {
    if (busy || !username) return;

    closeDialog();

    if (typeof openAppPage === 'function') {
      openAppPage('home');
    }
  });

  el('frtAuthRetry').addEventListener('click', async () => {
    if (busy || !retryAction) return;

    setBusy(true);

    try {
      await retryAction();
    } finally {
      setBusy(false);
    }
  });

      function showForgot(text = '', error = false) {
    recoveryUserId = null;

    panels.forgot.reset();
    el('frtForgotEmail').value = email.value.trim();

    showView(
      'forgot',
      '비밀번호 찾기',
      text || '가입한 이메일로 비밀번호 재설정 링크를 보내드려요.',
      error
    );
  }

  el('frtForgotOpen').addEventListener('click', () => {
    if (busy) return;

    password.value = '';
    confirm.value = '';

    showForgot();
  });

  el('frtForgotCancel').addEventListener('click', () => {
    if (busy) return;
    showLogin();
  });

  panels.forgot.addEventListener('submit', async (event) => {
    event.preventDefault();

    if (busy || !client) return;

    const recoveryEmail = el('frtForgotEmail');
    recoveryEmail.value = recoveryEmail.value.trim();

    if (!panels.forgot.reportValidity()) return;

    setBusy(true);
    message('재설정 메일을 요청하고 있어요.');

    try {
      const { error } = await client.auth.resetPasswordForEmail(
        recoveryEmail.value,
        {
          redirectTo:
            'https://freeruntrip.vercel.app/?auth=recovery'
        }
      );

      if (error) throw error;

      const recoveryNotice =
        '입력한 이메일로 가입된 계정이 있다면 비밀번호 재설정 이메일을 보내드려요.\n\n' +
        '받은편지함과 스팸함을 확인해 주세요.';

      message(recoveryNotice);
      window.alert(recoveryNotice);
    } catch (error) {
      message(errorMessage(error), true);
    } finally {
      setBusy(false);
    }
  });

  [
    el('frtResetPassword'),
    el('frtResetConfirm')
  ].forEach((input) => {
    input.addEventListener('input', () => {
      el('frtResetConfirm').setCustomValidity('');
    });
  });

  panels.reset.addEventListener('submit', async (event) => {
    event.preventDefault();

    if (busy || !client) return;

    if (!recoveryUserId) {
      showForgot(
        '재설정 인증을 확인하지 못했어요. 새 링크를 받아 주세요.',
        true
      );
      return;
    }

    const newPassword = el('frtResetPassword');
    const newConfirm = el('frtResetConfirm');

    newConfirm.setCustomValidity('');

    if (!panels.reset.reportValidity()) return;

    if (newPassword.value !== newConfirm.value) {
      newConfirm.setCustomValidity(
        '비밀번호가 일치하지 않습니다.'
      );
      newConfirm.reportValidity();
      return;
    }

    setBusy(true);
    message('비밀번호를 변경하고 있어요.');

    try {
      // 링크로 인증한 계정과 현재 계정이 같은지 다시 확인한다.
      const { data, error } = await client.auth.getUser();

      if (error || data.user?.id !== recoveryUserId) {
        recoveryUserId = null;

        showForgot(
          '재설정 인증이 만료되었거나 로그인 계정이 변경됐어요. 새 링크를 받아 주세요.',
          true
        );
        return;
      }

      const result = await client.auth.updateUser({
        password: newPassword.value
      });

      if (result.error) throw result.error;

      recoveryUserId = null;
      panels.reset.reset();

      showView(
        'resetDone',
        '비밀번호가 변경되었어요.'
      );

      dialog.scrollTop = 0;
    } catch (error) {
      const resetErrors = {
        same_password:
          '현재 비밀번호와 다른 새 비밀번호를 입력해 주세요.',
        weak_password:
          '비밀번호가 보안 조건을 충족하지 못했어요. 8자 이상으로 더 강한 비밀번호를 입력해 주세요.',
        session_not_found:
          '인증이 만료됐어요. 창을 닫고 비밀번호 찾기에서 새 링크를 받아 주세요.',
        reauthentication_needed:
          '다시 인증해야 해요. 창을 닫고 비밀번호 찾기에서 새 링크를 받아 주세요.'
      };

      message(
        resetErrors[error?.code] || errorMessage(error),
        true
      );
    } finally {
      newPassword.value = '';
      newConfirm.value = '';
      setBusy(false);
    }
  });

  el('frtResetDoneLogin').addEventListener('click', async () => {
    if (busy || !client) return;

    setBusy(true);

    try {
      // 재설정 링크로 만들어진 현재 브라우저의 세션을 정리한다.
      const { error } = await client.auth.signOut({
        scope: 'local'
      });

      if (error) throw error;

      await syncSession(null, true);

      showLogin(
        '변경한 비밀번호로 로그인해 주세요.'
      );
    } catch {
      message(
        '비밀번호는 변경됐지만 로그인 화면으로 이동하지 못했어요. 버튼을 다시 눌러 주세요.',
        true
      );
    } finally {
      setBusy(false);
    }
  });
    el('frtDeleteOpen').addEventListener('click', () => {
    if (busy || !user) return;

    clearGoogleDeleteState();
    showDelete();
  });

  el('frtDeleteCancel').addEventListener('click', async () => {
    if (busy) return;

    setBusy(true);

    try {
      clearGoogleDeleteState();
      panels.delete.reset();

      await deleteApi({
        action: 'cancel-google'
      }).catch(() => {});

      await syncSession({ user }, true);
    } finally {
      setBusy(false);
    }
  });

  el('frtDeleteGoogleVerify').addEventListener(
    'click',
    async () => {
      if (
        busy ||
        !client ||
        !user ||
        !hasGoogleIdentity(user)
      ) {
        return;
      }

      const targetUserId = user.id;

      clearGoogleDeleteState();
      setBusy(true);
      message('Google 본인 확인을 준비하고 있어요.');

      let leaving = false;

      try {
        const { data, error } =
          await client.auth.getSession();

        if (
          error ||
          !data.session?.access_token ||
          data.session.user.id !== targetUserId
        ) {
          throw new Error(
            '로그인 계정이 변경됐어요. 다시 로그인해 주세요.'
          );
        }

        const started = await deleteApi(
          { action: 'start-google' },
          data.session
        );

        if (
          !started.started ||
          started.userId !== targetUserId
        ) {
          throw new Error(
            '본인 확인을 시작하지 못했어요.'
          );
        }

        // 화면 복귀 확인용 ID만 저장한다.
        // 실제 탈퇴 권한은 서버에서 별도로 검증한다.
        sessionStorage.setItem(
          googleDeleteStorageKey,
          JSON.stringify({
            userId: targetUserId
          })
        );

        const result = await client.auth.signInWithOAuth({
          provider: 'google',
          options: {
            redirectTo:
              'https://freeruntrip.vercel.app/?auth=google-delete',
            queryParams: {
              prompt: 'select_account'
            },
            skipBrowserRedirect: true
          }
        });

        if (result.error || !result.data?.url) {
          throw new Error(
            'Google 인증 화면을 열지 못했어요.'
          );
        }

        window.location.assign(result.data.url);
        leaving = true;
      } catch (error) {
        clearGoogleDeleteState();

        message(
          error.message ||
          'Google 본인 확인을 시작하지 못했어요.',
          true
        );
      } finally {
        if (!leaving) {
          setBusy(false);
        }
      }
    }
  );

  panels.delete.addEventListener('submit', async (event) => {
    event.preventDefault();

    if (busy || !client || !user) return;

    const deletePassword = el('frtDeletePassword');
    const googleDelete = hasGoogleIdentity(user);

    if (
      googleDelete &&
      googleDeleteVerifiedUserId !== user.id
    ) {
      message(
        '먼저 Google로 본인 확인을 진행해 주세요.',
        true
      );
      return;
    }

    if (!panels.delete.reportValidity()) return;

    if (
      window.location.hostname !==
      'freeruntrip.vercel.app'
    ) {
      message(
        '회원 탈퇴는 freeruntrip.vercel.app에서 진행해 주세요.',
        true
      );
      return;
    }

    const targetUserId = user.id;

    setBusy(true);
    message('본인 확인 중이에요.');

    try {
      const { data, error } = await client.auth.getSession();

      if (error) throw error;

      if (
        !data.session?.access_token ||
        data.session.user.id !== targetUserId
      ) {
        throw new Error(
          '다시 로그인한 후 시도해 주세요.'
        );
      }

            // 먼저 본인 확인만 진행한다. 이 요청은 계정을 삭제하지 않는다.
      const verification = await deleteApi(
        googleDelete
          ? { action: 'verify-google' }
          : {
              action: 'verify-password',
              password: deletePassword.value
            },
        data.session
      );

      if (
        verification.verified !== true ||
        verification.userId !== targetUserId
      ) {
        throw new Error('본인 확인에 실패했어요.');
      }

      // 확인 중 계정이 바뀌거나 탈퇴 화면이 닫혔다면 중단한다.
      if (
        user?.id !== targetUserId ||
        view !== 'delete' ||
        !dialog.hasAttribute('open')
      ) {
        return;
      }

      const confirmed = window.confirm(
        '정말 계정을 삭제하시겠어요?\n\n' +
        '삭제한 계정은 복구할 수 없습니다.\n' +
        '계속하려면 확인, 돌아가려면 취소를 눌러 주세요.'
      );

      if (!confirmed) {
        clearGoogleDeleteState();
        panels.delete.reset();

        await deleteApi({
          action: 'cancel-google'
        }).catch(() => {});

        if (
          user?.id === targetUserId &&
          view === 'delete' &&
          dialog.hasAttribute('open')
        ) {
          showAccount();
        }

        return;
      }

      message('계정을 삭제하고 있어요.');
      const result = await deleteApi(
        {
          action: 'delete',
          ...(
            googleDelete
              ? { method: 'google' }
              : { password: deletePassword.value }
          ),
          confirm: 'DELETE'
        },
        data.session
      );

      if (result.deleted !== true) {
        throw new Error(
          '탈퇴 결과를 확인하지 못했어요. 다시 로그인하여 확인해 주세요.'
        );
      }

      clearGoogleDeleteState();
      panels.delete.reset();

      // 게스트 기록으로 전환하되 자동 홈 이동은 생략한다.
      // 뒤이어 발생하는 로그아웃 이벤트에서는 같은 계정이므로
      // 기록 전환과 홈 이동이 다시 실행되지 않는다.
      await frtSwitchRecordAccount(
        null,
        { navigate: false }
      );

      // 로그아웃 이벤트가 로그인 화면으로 바꾸지 않도록
      // 완료 화면 상태를 먼저 설정한다.
      showView(
        'deleted',
        '회원 탈퇴가 완료되었어요.'
      );

      await syncSession(null, true);
      dialog.scrollTop = 0;

      // 현재 브라우저의 인증 세션을 정리한다.
      try {
        await client.auth.signOut({
          scope: 'local'
        });
      } catch {
        // 서버의 계정 삭제는 이미 완료됐다.
      }
    } catch (error) {
      if (googleDelete) {
        clearGoogleDeleteState();
        showDelete();
      }

      message(
        error?.message ||
        '요청을 완료하지 못했어요. 연결 상태를 확인해 주세요.',
        true
      );
    } finally {
      deletePassword.value = '';
      setBusy(false);
    }
  });

  el('frtDeleteDoneConfirm').addEventListener('click', () => {
    if (busy) return;

    closeDialog();
    openAppPage('home');
  });
  logout.addEventListener('click', async () => {
    if (busy || !client) return;

    setBusy(true);
    message('로그아웃 중이에요.');

    try {
      const { error } = await client.auth.signOut({
        scope: 'local'
      });

      if (error) throw error;

      await syncSession(null, true);
      message('로그아웃됐어요.');
    } catch (error) {
      message(errorMessage(error), true);
    } finally {
      setBusy(false);
    }
  });

  updateMode();
  renderIdentity();

  if (client) {
    client.auth.onAuthStateChange((event, session) => {
      // SDK 인증 처리가 끝난 뒤 DB에 접근한다.
            // STEP 6-5-31-8B-2 인증 상태 변경 처리
      setTimeout(async () => {
        if (!initialized || event === 'INITIAL_SESSION') {
          return;
        }

        try {
          if (event === 'SIGNED_OUT') {
            clearGoogleDeleteState();

            await syncSession(null);

          } else if (
            !busy &&
            (event === 'SIGNED_IN' ||
              event === 'USER_UPDATED') &&
            session?.user?.id !== user?.id
          ) {
            await syncSession(session);

          } else {
            await frtSwitchRecordAccount(
              session?.user
            );
          }

        } catch (error) {
          console.error(
            '인증 상태 변경 처리 실패',
            error
          );
        }
      }, 0);
    });
  }

  void bootstrap();
})();
window.addEventListener(
  'online',
  function () {
    frtScheduleRecordsSync(0);
  }
);

function frtOnRecordsResume() {
  if (document.visibilityState === 'visible') {
    frtScheduleRecordsSync(350, true);
  }
}

window.addEventListener(
  'focus',
  frtOnRecordsResume
);

document.addEventListener(
  'visibilitychange',
  frtOnRecordsResume
);

window.addEventListener(
  'storage',
  function (event) {
    // STEP 6-5-31-8A 이전 저장 데이터 덮어쓰기 방지
    if (
      FRT_USE_RECORD_DB &&
      frtRecordsState.owner !== 'guest'
    ) {
      return;
    }

    if (
      frtRecordsState.ready &&
      event.key === frtRecordsKey()
    ) {
      try {
        runRecords =
          frtReadRecordsCache().records;

        frtRenderAccountRecords();
      } catch (error) {
        console.error(
          '계정 기록 갱신 실패:',
          error
        );
      }

      frtScheduleRecordsSync();
    }
  }
);
document.addEventListener(
  'click',
  function (event) {
    const target =
      event.target.closest(
        'button, input, a'
      );

    if (!target) return;

    const authAction =
      target.id === 'frtAccountOpen' ||
      (
        target.id !== 'frtAuthClose' &&
        target.closest(
          '#frtAccountDialog'
        )
      );

    const startAction =
      target === startBtn ||
      target === startRunTripFollowBtn ||
      target === createRunTripBtn;

    const hasUnfinishedActivity =
      isRunning ||
      (paused && seconds > 0) ||
      isRunTripFollowing ||
      isRunTripPaused ||
      isPhotoProcessing;

    if (
      (
        startAction &&
        !frtRecordsState.ready
      ) ||
      (
        authAction &&
        hasUnfinishedActivity
      )
    ) {
      event.preventDefault();
      event.stopImmediatePropagation();

      alert(
        frtRecordsState.ready
          ? '진행 중인 기록과 사진을 저장한 뒤 계정을 변경해 주세요.'
          : '계정을 확인한 뒤 다시 시도해 주세요.'
      );
    }
  },
  true
);
/* 일반 러닝 기록 사진 */
let frtRunningPhotoTarget = null;
let frtRunningPhotoBusy = false;
let frtRunningPhotoRenderVersion = 0;

function frtRunningPhotoAccountMatches(target) {
  return Boolean(
    target &&
    frtRecordsState.ready &&
    frtRecordsState.owner === target.owner &&
    frtRecordsState.epoch === target.epoch
  );
}

async function frtShowRunningPhotos(record) {
  const version =
    ++frtRunningPhotoRenderVersion;

  const section = document.getElementById(
    'frtRunningPhotoActions'
  );

  if (!section) {
    return;
  }

  const running =
    getRecordActivityType(record) === 'running';

  section.classList.toggle(
    'hidden',
    !running
  );

  const oldActions =
    detailTakePhotoBtn?.closest(
      '.detail-photo-actions'
    );

  if (oldActions) {
    oldActions.classList.toggle(
      'hidden',
      running
    );
  }

  const list = document.getElementById(
    'frtRunningPhotoList'
  );

  const status = document.getElementById(
    'frtRunningPhotoStatus'
  );

  if (!list || !status) {
    return;
  }

  list.replaceChildren();
  status.textContent = '';

  if (!running) {
    return;
  }

  const target = {
    id: String(record.id),
    owner: frtRecordsState.owner,
    epoch: frtRecordsState.epoch
  };

  const isCurrentView = function () {
    return (
      frtRunningPhotoAccountMatches(target) &&
      version === frtRunningPhotoRenderVersion &&
      String(selectedDetailRecord?.id) ===
        target.id
    );
  };

  try {
    const photoIds =
      Array.isArray(record.photoIds)
        ? record.photoIds
        : [];

    const photos =
      await getRunTripPhotosByIds(
        photoIds,
        target.owner
      );

    if (!isCurrentView()) {
      return;
    }

    photos.forEach(function (photo) {
      const image =
        document.createElement('img');

      image.src = photo.dataUrl;
      image.alt = '러닝 기록 사진';
      image.loading = 'lazy';

      list.appendChild(image);
    });
  } catch (error) {
    console.error(
      '일반 러닝 사진 조회 실패:',
      error
    );

    if (isCurrentView()) {
      status.textContent =
        '사진을 불러오지 못했어요. 기록을 다시 열어주세요.';
    }
  }
}
function frtChooseRunningPhoto(inputId) {
  if (
    frtRunningPhotoBusy ||
    !frtRecordsState.ready ||
    !selectedDetailRecord ||
    getRecordActivityType(selectedDetailRecord) !== 'running'
  ) {
    return;
  }

  const input = document.getElementById(inputId);

  if (!input) {
    return;
  }

  // 사진 선택을 시작한 계정과 기록을 기억한다.
  frtRunningPhotoTarget = {
    id: String(selectedDetailRecord.id),
    owner: frtRecordsState.owner,
    epoch: frtRecordsState.epoch
  };

  input.value = '';
  input.click();
}

async function frtSaveRunningPhoto(event) {
  const input = event.target;
  const file = input.files?.[0];
  const target = frtRunningPhotoTarget;

  if (
    !file ||
    frtRunningPhotoBusy ||
    !frtRunningPhotoAccountMatches(target)
  ) {
    return;
  }

  const status = document.getElementById(
    'frtRunningPhotoStatus'
  );

  const buttons = [
    document.getElementById('frtRunningCameraBtn'),
    document.getElementById('frtRunningAlbumBtn')
  ].filter(Boolean);

  const isCurrentView = function () {
    return (
      frtRunningPhotoAccountMatches(target) &&
      String(selectedDetailRecord?.id) === target.id
    );
  };

  frtRunningPhotoBusy = true;

  buttons.forEach(function (button) {
    button.disabled = true;
  });

  let database = null;
  let photoId = null;
  let linked = false;

  try {
    if (status && isCurrentView()) {
      status.textContent = '사진을 저장하고 있어요.';
    }

    const dataUrl = await compressRunPhoto(file);

    if (!frtRunningPhotoAccountMatches(target)) {
      return;
    }

    const record = runRecords.find(function (item) {
      return String(item.id) === target.id;
    });

    if (!record) {
      throw new Error('사진을 추가할 기록이 없습니다.');
    }

    database = await openRunTripPhotoDatabase(
      target.owner
    );

    if (!frtRunningPhotoAccountMatches(target)) {
      return;
    }

    photoId =
      `running-photo-${Date.now()}-` +
      Math.random().toString(36).slice(2, 10);

    // 이미지 본문은 계정별 IndexedDB에 저장한다.
    await new Promise(function (resolve, reject) {
      const transaction = database.transaction(
        RUNTRIP_PHOTO_STORE_NAME,
        'readwrite'
      );

      const store = transaction.objectStore(
        RUNTRIP_PHOTO_STORE_NAME
      );

      store.put({
        id: photoId,
        recordId: Number(record.id),
        sessionId: null,
        activityType: 'running',
        source: 'activity',
        checkpointNumber: null,
        placeName: '',
        elapsedSeconds: durationToSeconds(
          record.duration
        ),
        distanceMeters:
          (Number(record.distance) || 0) * 1000,
        latitude: null,
        longitude: null,
        accuracy: null,
        capturedAt: new Date().toISOString(),
        fileName: file.name || '',
        mimeType: 'image/jpeg',
        dataUrl: dataUrl
      });

      transaction.oncomplete = function () {
        resolve();
      };

      transaction.onerror = function () {
        reject(
          transaction.error ||
          new Error('사진 저장 실패')
        );
      };

      transaction.onabort = function () {
        reject(
          transaction.error ||
          new Error('사진 저장 취소')
        );
      };
    });

    if (!frtRunningPhotoAccountMatches(target)) {
      return;
    }

        // STEP 6-5-31-6-8 일반 러닝 사진 연결
    const result = await frtSaveRecordChange(
      target.owner,
      target.epoch,
      records => {
        const item = records.find(
          row => String(row.id) === target.id
        );

        if (!item) {
          throw new Error('기록이 삭제되었습니다.');
        }

        const ids = Array.isArray(item.photoIds)
          ? item.photoIds
          : [];

        if (!ids.includes(photoId)) {
          item.photoIds = [...ids, photoId];
        }

        return records;
      }
    );

    if (!result.success) {
      throw result.error ||
        new Error('사진 연결 저장 실패');
    }

    linked = true;

    if (
      !result.current ||
      !frtRunningPhotoAccountMatches(target)
    ) {
      return;
    }

    runRecords = result.records;

    renderRunRecords();
    renderRecordProfileFeed();

    if (isCurrentView()) {
      selectedDetailRecord = runRecords.find(
        function (item) {
          return String(item.id) === target.id;
        }
      );

      await frtShowRunningPhotos(
        selectedDetailRecord
      );

      if (status && isCurrentView()) {
        status.textContent =
          target.owner === 'guest'
            ? '사진을 저장했어요. 게스트 기록은 이 브라우저에만 저장돼요.'
            : '사진을 이 기기에 저장했어요. 서버 동기화 상태는 기록 화면에서 확인해 주세요.';
      }
    }
  } catch (error) {
    console.error(
      '일반 러닝 사진 저장 실패:',
      error
    );

    if (status && isCurrentView()) {
      status.textContent = linked
        ? '사진은 저장됐어요. 기록을 다시 열어 주세요.'
        : '사진을 저장하지 못했어요. 다시 시도해 주세요.';
    }
  } finally {
    // 기록 연결에 실패한 사진은 남겨두지 않는다.
    if (database && photoId && !linked) {
      try {
        await new Promise(function (resolve) {
          const transaction = database.transaction(
            RUNTRIP_PHOTO_STORE_NAME,
            'readwrite'
          );

          transaction
            .objectStore(RUNTRIP_PHOTO_STORE_NAME)
            .delete(photoId);

          const finish = function () {
            resolve();
          };

          transaction.oncomplete = finish;
          transaction.onerror = finish;
          transaction.onabort = finish;
        });
      } catch (error) {
        console.warn(
          '연결되지 않은 사진 정리 실패:',
          error
        );
      }
    }

    if (database) {
      database.close();
    }

    frtRunningPhotoBusy = false;

    buttons.forEach(function (button) {
      button.disabled = false;
    });

    input.value = '';
  }
}

document
  .getElementById('frtRunningCameraBtn')
  ?.addEventListener('click', function () {
    frtChooseRunningPhoto(
      'frtRunningCameraInput'
    );
  });

document
  .getElementById('frtRunningAlbumBtn')
  ?.addEventListener('click', function () {
    frtChooseRunningPhoto(
      'frtRunningAlbumInput'
    );
  });

document
  .getElementById('frtRunningCameraInput')
  ?.addEventListener(
    'change',
    frtSaveRunningPhoto
  );

document
  .getElementById('frtRunningAlbumInput')
  ?.addEventListener(
    'change',
    frtSaveRunningPhoto
  );
  /* 콘텐츠 편집 화면: 사진 선택 */
/* RunTrip 사진 기록 편집 - 경로 표시 및 숨김 */
const routeBtn = document.getElementById('frtRouteToggle');
let routeHidden = false;

routeBtn.addEventListener('click', function () {
  if (
    !frtStatsEditingIsReady() ||
    frtContentState.saving ||
    frtContentState.publishing ||
    frtContentState.statsDrag
  ) {
    return;
  }

  routeHidden = !routeHidden;

  routeBtn.textContent = routeHidden
    ? '경로 다시 표시'
    : '경로 숨기기';

  frtDrawContentPreview();
});
  const frtContentUI = {
  editor: document.getElementById('frtContentEditor'),
  open: document.getElementById('frtOpenContentEditorBtn'),
  close: document.getElementById('frtCloseContentEditorBtn'),
  photos: document.getElementById('frtContentSavedPhotos'),
  album: document.getElementById('frtContentAlbumBtn'),
  input: document.getElementById('frtContentAlbumInput'),
  canvas: document.getElementById('frtContentCanvas'),
  hint: document.getElementById('frtContentEmptyHint'),
  status: document.getElementById('frtContentEditorStatus'),
  controls: document.getElementById('frtContentEditControls'),
  save: document.getElementById('frtContentSaveToPhoneBtn'),
  publish: document.getElementById('frtContentPublishBtn')
};

const frtContentState = {
  session: 0,
  imageRequest: 0,
  saving: false,
  publishing: false,
  open: false,
  owner: null,
  epoch: 0,
  record: null,
  image: null,
  statsLayout: { x: 0.5, y: 0.3, scale: 1 },
  statsBounds: null,
  statsDrag: null,
  selectedElement: 'stats',
  logoImage: null,
  logoTextWhite: false,
  logoLayout: { x: 0.5, y: 0.49, scale: 1 },
  logoBounds: null,
  routeLayout: { x: 0.5, y: 0.68, scale: 1 },
  routeBounds: null,
  previousFocus: null,
  previousOverflow: ''
};

function frtContentIsCurrent(session) {
  return (
    frtContentState.open &&
    frtContentState.session === session &&
    frtRecordsState.ready &&
    frtContentState.owner === frtRecordsState.owner &&
    frtContentState.epoch === frtRecordsState.epoch
  );
}

function frtCloseContentEditor() {
  if (frtPostEdit?.target) return frtReturnToPost(frtPostEdit);
  if (frtPostEdit) return frtExitExisting();

  if (!frtContentState.open) {
    return;
  }

  // 게시글 작성 화면에서 사진 편집 화면으로 복귀
  if (
    frtContentUI.editor.classList.contains('frt-writing')
  ) {
    if (frtContentState.publishing) {
      return;
    }

    frtSetWriting(false);

    frtContentUI.status.textContent = '';

    frtEnableStatsEditing();

    return;
  }

  frtContentState.open = false;
  frtAlbumFiles.length = 0;
  frtContentState.session += 1;
  frtContentState.imageRequest += 1;
  frtContentState.image = null;
  frtContentState.record = null;

  frtContentUI.editor.classList.add('hidden');
  frtContentUI.photos.replaceChildren();
  frtContentUI.input.value = '';

  const context = frtContentUI.canvas.getContext('2d');

  if (context) {
    context.clearRect(
      0,
      0,
      frtContentUI.canvas.width,
      frtContentUI.canvas.height
    );
  }

  document.body.style.overflow =
    frtContentState.previousOverflow;

  frtContentState.previousFocus?.focus({
    preventScroll: true
  });
}

async function frtSelectContentPhoto(
  source,
  selectedButton = null,
  background = null
) {
  if (
    frtPostEdit &&
    (!frtPostEdit.target || frtContentState.saving)
  ) {
    return;
  }

  const session = frtContentState.session;
  const request = ++frtContentState.imageRequest;

  if (!frtContentIsCurrent(session)) {
    return;
  }

  // STEP 4 사진 로딩 중 버튼 잠금
  if (frtPostEdit) {
    frtPostEdit.loading = true;
    frtContentUI.publish.disabled = true;
    frtContentUI.save.disabled = true;
  }

  frtContentUI.status.textContent =
    '사진을 불러오고 있어요.';

  try {
    const image = await new Promise(function (resolve, reject) {
      const nextImage = new Image();

      nextImage.onload = function () {
        resolve(nextImage);
      };

      nextImage.onerror = function () {
        reject(new Error('이미지를 읽지 못했습니다.'));
      };

      nextImage.src = source;
    });

    if (
      !frtContentIsCurrent(session) ||
      request !== frtContentState.imageRequest
    ) {
      return;
    }

    const canvas = frtContentUI.canvas;
    const context = canvas.getContext('2d');

    if (!context) {
      throw new Error('합성 화면을 준비하지 못했습니다.');
    }

    // 사진 전체가 보이도록 원래 비율을 유지한다.
    // 긴 변은 최대 1600픽셀로 제한한다.
    const ratio = Math.min(
      1,
      1600 / Math.max(image.naturalWidth, image.naturalHeight)
    );

    canvas.width = Math.max(
      1,
      Math.round(image.naturalWidth * ratio)
    );

    canvas.height = Math.max(
      1,
      Math.round(image.naturalHeight * ratio)
    );

    frtContentState.image = image;

    // STEP 5-7-7-2 선택한 배경 사진 정보 기록
    frtContentState.background = background;

    frtContentState.statsDrag = null;

    frtDrawContentPreview();
    frtEnableStatsEditing();
    frtLoadContentLogo();

    frtContentUI.hint.classList.add('hidden');
    canvas.classList.remove('hidden');

    frtContentUI.photos
      .querySelectorAll('button')
      .forEach(function (button) {
        button.setAttribute(
          'aria-pressed',
          String(button === selectedButton)
        );
      });

    frtContentUI.status.textContent = '';
  } catch (error) {
    console.error('콘텐츠 사진 불러오기 실패:', error);

    if (
      frtContentIsCurrent(session) &&
      request === frtContentState.imageRequest
    ) {
      frtContentUI.status.textContent =
        '사진을 불러오지 못했어요. 다른 사진을 선택해 주세요.';
    }
  } finally {
    // STEP 4 사진 로딩 완료 후 버튼 복구
    if (
      frtPostEdit?.target &&
      frtContentIsCurrent(session) &&
      request === frtContentState.imageRequest
    ) {
      frtPostEdit.loading = false;

      if (frtContentState.image) {
        frtEnableStatsEditing();
      }
    }
  }
}

async function frtOpenContentEditor() {
  if (
    frtContentState.open ||
    !selectedDetailRecord ||
    !frtRecordsState.ready
  ) {
    return;
  }

  const record = runRecords.find(function (item) {
    return String(item.id) === String(selectedDetailRecord.id);
  });

  if (!record) {
    return;
  }

  const session = ++frtContentState.session;
    frtAlbumFiles.length = 0;

  frtContentState.open = true;
  frtContentState.saving = false;
  frtContentState.publishing = false;

  // 항상 사진 편집 화면부터 시작
  frtSetWriting(false);
  frtContentState.owner = frtRecordsState.owner;
  frtContentState.epoch = frtRecordsState.epoch;
  frtContentState.record = normalizeActivityRecord(record);

  document.getElementById('frtContentCaption').value =
    String(record.publishedCaption || '');

  frtContentState.previousFocus = document.activeElement;
  frtContentState.previousOverflow = document.body.style.overflow;

  document.body.style.overflow = 'hidden';

  return frtPreparePhotoEditor(record, session);
}

// STEP 4 신규 게시와 게시물 수정 공통 공유하기 화면
// STEP 5-7-7-1 현재 사진의 편집 설정 복사
function frtCapturePhotoSettings() {
  const s = frtContentState;

  if (!s.image) return null;

  return {
    version: 1,

    // STEP 5-7-7-2 배경 사진 식별 정보
    background: s.background
      ? { ...s.background }
      : null,

    // 운동 기록 위치 및 크기
    statsLayout: { ...s.statsLayout },

    // 로고 위치 및 크기
    logoLayout: { ...s.logoLayout },

    // 경로 위치 및 크기
    routeLayout: { ...s.routeLayout },

    // 페이스 무드 표시 방식
    statsMoodOnly: !!s.statsMoodOnly,

    // 로고 글자 색상
    logoTextWhite: !!s.logoTextWhite,

    // 경로 숨기기 여부
    routeHidden
  };
}
async function frtPreparePhotoEditor(record, session) {
  frtContentState.image = null;

  // STEP 5-7-7-4 이전 배경 사진 정보 초기화
  frtContentState.background = null;

  frtContentState.statsLayout = {
    x: 0.5,
    y: 0.3,
    scale: 1
  };
  frtContentState.statsMoodOnly = false;

  routeHidden = false;
  routeBtn.hidden = true;
  routeBtn.textContent = '경로 숨기기';

  frtContentState.statsBounds = null;
  frtContentState.statsDrag = null;
  frtContentState.selectedElement = 'stats';
  frtContentState.logoTextWhite = false;
  frtContentState.logoLayout = {
    x: 0.5,
    y: 0.49,
    scale: 1
  };
  frtContentState.logoBounds = null;
  frtContentState.routeLayout = {
    x: 0.5,
    y: 0.68,
    scale: 1
  };
  frtContentState.routeBounds = null;

  frtContentUI.photos.replaceChildren();
  frtContentUI.canvas.classList.add('hidden');

  // STEP 4-A 기록 사진 선택 안내
  frtContentUI.hint.textContent =
    '배경으로 사용할 기록 사진을 선택해 주세요.';

  frtContentUI.hint.classList.remove('hidden');
  frtContentUI.input.value = '';

  // 합성·저장 처리는 다음 단계에서 연결한다.
  frtContentUI.controls.disabled = true;
  frtContentUI.save.disabled = true;
  frtContentUI.publish.disabled = true;

  frtContentUI.status.textContent =
   '기록의 사진을 불러오고 있어요.';

  frtContentUI.editor.classList.remove('hidden');
  frtContentUI.editor.scrollTop = 0;
  frtContentUI.close.focus({ preventScroll: true });

  try {
    const photoIds = Array.isArray(record.photoIds)
      ? record.photoIds
      : [];

    const photos = await getRunTripPhotosByIds(
      photoIds,
      frtContentState.owner
    );

    if (!frtContentIsCurrent(session)) {
      return;
    }

    const sources = [];

    // 예전 방식으로 저장한 사진도 지원한다.
    if (record.photo) {
      sources.push(record.photo);
    }

    photos.forEach(function (photo) {
      if (photo.dataUrl && !sources.includes(photo.dataUrl)) {
        sources.push(photo.dataUrl);
      }
    });

    sources.forEach(function (source, index) {
      const button = document.createElement('button');
      button.type = 'button';
      button.setAttribute('aria-pressed', 'false');
      button.setAttribute(
        'aria-label',
        `저장된 사진 ${index + 1} 선택`
      );

      const image = document.createElement('img');
      image.src = source;
      image.alt = '';
      image.loading = 'lazy';

      button.appendChild(image);

      // STEP 5-7-7-2 기존 기록 사진의 고유 ID 확인
      const match = photos.find(photo =>
        photo.dataUrl === source &&
        photo.id != null
      );

      // 기존 방식으로 저장된 사진도 지원
      const background = match
        ? { kind: 'photo', id: match.id }
        : source === record.photo
          ? { kind: 'legacy' }
          : null;

      button.addEventListener('click', function () {
        void frtSelectContentPhoto(
          source,
          button,
          background
        );
      });

      frtContentUI.photos.appendChild(button);
    });

    // STEP 4-A 기록에 사진이 없는 경우
    if (!sources.length) {
      frtContentUI.hint.textContent =
        '사용할 수 있는 사진이 없어요. 상세 기록에서 사진을 남겨 주세요.';
    }

    frtContentUI.status.textContent = '';

    // STEP 5-7-7-4 기록 사진 재편집에서만 복원
    const target = frtPostEdit?.target;

    if (!target || !frtEditActive(frtPostEdit)) {
      return;
    }

    // 현재 수정 중인 설정 또는 기존 게시 설정
    const saved = target.file
      ? target.photoSettings
      : record.publishedPhotoSettings;

    // 편집 설정이 없는 기존 게시물은 기존 방식 유지
    if (saved?.version !== 1) return;

    const s = frtContentState;

    // 운동 기록, 로고, 경로 위치 및 크기 복원
    for (const key of [
      'statsLayout',
      'logoLayout',
      'routeLayout'
    ]) {
      const layout = saved[key];

      if (!layout) continue;

      const { x, y, scale } = layout;

      // 잘못된 위치 및 확대 비율 적용 방지
      if (
        Number.isFinite(x) &&
        x >= 0 &&
        x <= 1 &&
        Number.isFinite(y) &&
        y >= 0 &&
        y <= 1 &&
        Number.isFinite(scale) &&
        scale >= 0.3 &&
        scale <= 2
      ) {
        s[key] = { x, y, scale };
      }
    }

    // 페이스 무드 표시 방식 복원
    s.statsMoodOnly = saved.statsMoodOnly === true;

    // 로고 글자 색상 복원
    s.logoTextWhite = saved.logoTextWhite === true;

    // 경로 숨김 상태 복원
    routeHidden = saved.routeHidden === true;

    if (routeHidden) {
      routeBtn.hidden = false;
      routeBtn.textContent = '경로 다시 표시';
    }

    // 저장된 배경 사진 찾기
    const bg = saved.background;

    let source = null;

    if (bg?.kind === 'photo' && bg.id != null) {
      source = photos.find(
        photo => photo.id === bg.id
      )?.dataUrl;

    } else if (bg?.kind === 'legacy') {
      source = record.photo;
    }

    // 배경 사진이 없으면 직접 선택할 수 있도록 유지
    const index = sources.indexOf(source);

    if (index < 0) return;

    // 기존 사진 선택 함수를 이용해 자동 복원
    await frtSelectContentPhoto(
      source,
      frtContentUI.photos.children[index],
      { ...bg }
    );

  } catch (error) {
    console.error('기록 사진 조회 실패:', error);

    if (frtContentIsCurrent(session)) {
      frtContentUI.hint.textContent =
        '기록 사진을 불러오지 못했어요. 잠시 후 다시 시도해 주세요.';

      frtContentUI.status.textContent = '';
    }
  }
}

frtContentUI.open?.addEventListener(
  'click',
  frtOpenContentEditor
);

frtContentUI.close?.addEventListener(
  'click',
  frtCloseContentEditor
);

// STEP 4-A 공유하기에서는 기록에 저장된 사진만 사용
frtContentUI.album?.remove();
frtContentUI.input?.remove();

frtContentUI.editor?.addEventListener('keydown', function (event) {
  if (!frtContentState.open) {
    return;
  }

  if (event.key === 'Escape') {
    event.preventDefault();
    frtCloseContentEditor();
    return;
  }

  if (event.key !== 'Tab') {
    return;
  }

  const focusable = Array.from(
    frtContentUI.editor.querySelectorAll(
      'button, input, select, [tabindex]'
    )
  ).filter(function (element) {
    return (
      !element.matches(':disabled') &&
      element.tabIndex >= 0 &&
      element.getClientRects().length > 0
    );
  });

  const first = focusable[0];
  const last = focusable[focusable.length - 1];

  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    last?.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first?.focus();
  }
});
/* 콘텐츠 배경과 기록 세트 그리기 */
function frtDrawContentPreview() {
  const image = frtContentState.image;
  const record = frtContentState.record;

  if (
    !image ||
    !record ||
    !frtContentIsCurrent(frtContentState.session)
  ) {
    return;
  }

  const canvas = frtContentUI.canvas;
  const context = canvas.getContext('2d');

  if (!context) {
    return;
  }

  const width = canvas.width;
  const height = canvas.height;

  context.clearRect(0, 0, width, height);

    context.drawImage(
    image,
    0,
    0,
    width,
    height
  );

  // 러닝 및 RunTrip 사진 기록의 경로 표시 및 숨김
  if (routeHidden) {
    frtContentState.routeBounds = null;
  } else {
    frtDrawContentRoute(
      context,
      record,
      width,
      height
    );

    routeBtn.hidden = !frtContentState.routeBounds;
  }

  // 사진 비율에 맞춰 기본 글자 크기를 정한다.
  const layout = frtContentState.statsLayout;
  const baseSize = Math.min(width, height) * layout.scale;
  const centerX = width * layout.x;
  const centerY = height * layout.y;
  const lineGap = baseSize * 0.085;
  const maxTextWidth = width * 0.86;

  const distance = Number(record.distance);

  const distanceText = Number.isFinite(distance)
    ? `${distance.toFixed(2)} km`
    : '거리 정보 없음';

  const moodText =
    String(record.emotionalPace || '').trim() ||
    '감성 페이스 미선택';

  const durationText =
    String(record.duration || '').trim() ||
    '시간 정보 없음';

    const moodLine = {
    text: moodText,
    size: baseSize * 0.044,
    y: centerY
  };

  const lines = frtContentState.statsMoodOnly ? [moodLine] : [
    {
      text: distanceText,
      size: baseSize * 0.07,
      y: centerY - lineGap
    },
    moodLine,
    {
      text: durationText,
      size: baseSize * 0.06,
      y: centerY + lineGap
    }
  ];

  context.save();

  context.fillStyle = '#ffffff';
  context.textAlign = 'center';
  context.textBaseline = 'middle';

  // 밝은 사진에서도 글자가 보이도록 그림자를 넣는다.
  context.shadowColor = 'rgba(0, 0, 0, 0.65)';
  context.shadowBlur = baseSize * 0.012;
  context.shadowOffsetY = baseSize * 0.003;

  let textLeft = Infinity;
  let textRight = -Infinity;
  let textTop = Infinity;
  let textBottom = -Infinity;
  lines.forEach(function (line) {
    let fontSize = line.size;

    context.font =
      `700 ${fontSize}px system-ui, sans-serif`;

    const measuredWidth =
      context.measureText(line.text).width;

    if (measuredWidth > maxTextWidth) {
      fontSize *= maxTextWidth / measuredWidth;

      context.font =
        `700 ${fontSize}px system-ui, sans-serif`;
    }

    context.fillText(
      line.text,
      centerX,
      line.y
    );
    const textWidth = context.measureText(line.text).width;

    textLeft = Math.min(textLeft, centerX - textWidth / 2);
    textRight = Math.max(textRight, centerX + textWidth / 2);
    textTop = Math.min(textTop, line.y - fontSize * 0.65);
    textBottom = Math.max(textBottom, line.y + fontSize * 0.65);
  });

    context.restore();

  const padding = Math.min(width, height) * 0.025;

    frtContentState.statsBounds = {
    left: textLeft - padding,
    right: textRight + padding,
    top: textTop - padding,
    bottom: textBottom + padding
  };

  frtDrawContentLogo(context, width, height);
}
/* 콘텐츠 사진 위에 실제 이동 경로 그리기 */
function frtDrawContentRoute(context, record, width, height) {
  frtContentState.routeBounds = null;

  const layout = frtContentState.routeLayout;
  const routeData = getDetailRouteData(record);
  const segments = [];

  // 저장된 좌표는 [위도, 경도] 순서다.
  // 잘못된 좌표가 있으면 해당 지점에서 선을 끊는다.
  routeData.actualSegments.forEach(function (segment) {
    let current = [];

    function finishSegment() {
      if (current.length >= 2) {
        segments.push(current);
      }

      current = [];
    }

    segment.forEach(function (point) {
      if (
        !Array.isArray(point) ||
        point.length < 2 ||
        point[0] == null ||
        point[1] == null ||
        point[0] === '' ||
        point[1] === ''
      ) {
        finishSegment();
        return;
      }

      const latitude = Number(point[0]);
      const longitude = Number(point[1]);

      if (
        !Number.isFinite(latitude) ||
        !Number.isFinite(longitude) ||
        Math.abs(latitude) > 90 ||
        Math.abs(longitude) > 180
      ) {
        finishSegment();
        return;
      }

      current.push([latitude, longitude]);
    });

    finishSegment();
  });

  if (segments.length === 0) {
    return;
  }

  const firstPoint = segments[0][0];
  const radians = Math.PI / 180;
  const longitudeScale = Math.cos(firstPoint[0] * radians);

  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;

  const projectedSegments = segments.map(function (segment) {
    return segment.map(function (point) {
      // 날짜 변경선을 지나는 경우에도 경도가 크게 튀지 않게 한다.
      const longitudeDifference =
        ((point[1] - firstPoint[1] + 540) % 360) - 180;

      const x = longitudeDifference * longitudeScale;
      const y = -(point[0] - firstPoint[0]);

      minX = Math.min(minX, x);
      maxX = Math.max(maxX, x);
      minY = Math.min(minY, y);
      maxY = Math.max(maxY, y);

      return [x, y];
    });
  });

  const spanX = maxX - minX;
  const spanY = maxY - minY;

  // 좌표가 모두 같은 경우에는 경로를 그리지 않는다.
  if (spanX === 0 && spanY === 0) {
    return;
  }



  const boxWidth = width * 0.66 * layout.scale;
  const boxHeight = height * 0.28 * layout.scale;

  const scale = Math.min(
    spanX > 0 ? boxWidth / spanX : Infinity,
    spanY > 0 ? boxHeight / spanY : Infinity
  );

  const routeCenterX = (minX + maxX) / 2;
  const routeCenterY = (minY + maxY) / 2;

  const centerX = width * layout.x;
  const centerY = height * layout.y;
  const baseSize = Math.min(width, height);

  context.save();

  context.strokeStyle = '#81dad8';
  context.lineWidth = Math.max(2, baseSize * 0.008);
  context.lineCap = 'round';
  context.lineJoin = 'round';

  context.shadowColor = 'rgba(0, 0, 0, 0.45)';
  context.shadowBlur = baseSize * 0.008;
  context.shadowOffsetY = baseSize * 0.002;

  context.beginPath();

  projectedSegments.forEach(function (segment) {
    segment.forEach(function (point, index) {
      const x = centerX + (point[0] - routeCenterX) * scale;
      const y = centerY + (point[1] - routeCenterY) * scale;

      if (index === 0) {
        context.moveTo(x, y);
      } else {
        context.lineTo(x, y);
      }
    });
  });

    context.stroke();
  context.restore();

  const padding = baseSize * 0.025;
  const halfWidth = spanX * scale / 2;
  const halfHeight = spanY * scale / 2;

  frtContentState.routeBounds = {
    left: centerX - halfWidth - padding,
    right: centerX + halfWidth + padding,
    top: centerY - halfHeight - padding,
    bottom: centerY + halfHeight + padding
  };
}
/* 콘텐츠 로고 불러오기 */
let frtContentLogoPromise = null;

async function frtLoadContentLogo() {
  const session = frtContentState.session;

  try {
    if (!frtContentState.logoImage) {
      if (!frtContentLogoPromise) {
        frtContentLogoPromise = new Promise(function (resolve, reject) {
          const image = new Image();

          image.onload = function () {
            resolve(image);
          };

          image.onerror = function () {
            reject(new Error('로고 파일을 불러오지 못했습니다.'));
          };

          image.src = './freeruntrip-logo.png';
        });
      }

      const image = await frtContentLogoPromise;

      if (!frtContentIsCurrent(session)) {
        return;
      }

      frtContentState.logoImage = image;
    }

    if (!frtContentIsCurrent(session)) {
      return;
    }

    frtDrawContentPreview();
    frtEnableStatsEditing();
  } catch (error) {
    frtContentLogoPromise = null;

    if (frtContentIsCurrent(session)) {
      frtContentUI.status.textContent =
        '로고를 불러오지 못했어요. 프로젝트 폴더의 freeruntrip-logo.png 파일을 확인해 주세요.';
    }
  }
}

/* 원본 비율을 유지하며 로고 그리기 */
// 원본 로고에서 글자 영역만 흰색으로 변환한다.
let frtWhiteTextLogoCache = null;
let frtWhiteTextLogoSource = null;

function frtGetWhiteTextLogo(image) {
  if (
    frtWhiteTextLogoCache &&
    frtWhiteTextLogoSource === image
  ) {
    return frtWhiteTextLogoCache;
  }

  const width = image.naturalWidth;
  const height = image.naturalHeight;

  // 현재 원본(1272 × 1237)의 그림과 글자 사이 경계
  const textTop = Math.round(height * 998 / 1237);

  const textLayer = document.createElement('canvas');
  textLayer.width = width;
  textLayer.height = height - textTop;

  const textContext = textLayer.getContext('2d');

  textContext.drawImage(
    image,
    0, textTop, width, height - textTop,
    0, 0, width, height - textTop
  );

  // 글자의 투명도와 윤곽을 유지하며 색상만 변경
  textContext.globalCompositeOperation = 'source-in';
  textContext.fillStyle = '#ffffff';
  textContext.fillRect(
    0, 0, textLayer.width, textLayer.height
  );

  const result = document.createElement('canvas');
  result.width = width;
  result.height = height;

  const resultContext = result.getContext('2d');

  resultContext.drawImage(
    image,
    0, 0, width, textTop,
    0, 0, width, textTop
  );
  resultContext.drawImage(textLayer, 0, textTop);

  frtWhiteTextLogoSource = image;
  frtWhiteTextLogoCache = result;

  return result;
}
function frtDrawContentLogo(context, width, height) {
  const image = frtContentState.logoImage;

  frtContentState.logoBounds = null;

  if (!image || !image.naturalWidth || !image.naturalHeight) {
    return;
  }

  const layout = frtContentState.logoLayout;
  const baseSize = Math.min(width, height);

  const logoWidth = baseSize * 0.18 * layout.scale;
  const logoHeight =
    logoWidth * image.naturalHeight / image.naturalWidth;

  const x = width * layout.x - logoWidth / 2;
  const y = height * layout.y - logoHeight / 2;

  context.save();
  const logoSource = frtContentState.logoTextWhite
  ? frtGetWhiteTextLogo(image)
  : image;

  context.drawImage(
  logoSource, x, y, logoWidth, logoHeight
  );
  context.restore();

  const padding = baseSize * 0.015;

  frtContentState.logoBounds = {
    left: x - padding,
    right: x + logoWidth + padding,
    top: y - padding,
    bottom: y + logoHeight + padding
  };
}

/* 선택한 요소의 위치·크기 상태 */
function frtSelectedContentLayout() {
  const selected = frtContentState.selectedElement;

  if (selected === 'route') {
    return frtContentState.routeLayout;
  }

  if (selected === 'logo') {
    return frtContentState.logoLayout;
  }

  return frtContentState.statsLayout;
}

function frtSelectedContentBounds() {
  const selected = frtContentState.selectedElement;

  if (selected === 'route') {
    return frtContentState.routeBounds;
  }

  if (selected === 'logo') {
    return frtContentState.logoBounds;
  }

  return frtContentState.statsBounds;
}

/* 이미지 위에서 직접 이동·크기 조절 */
function frtEnableStatsEditing() {
  frtContentUI.controls.disabled = false;

  // STEP 4 사진 로딩 중 저장 및 다음 버튼 잠금
  const busy =
    frtPostEdit?.loading ||
    frtContentState.saving ||
    frtContentState.publishing;

  const imageReady =
    Boolean(frtContentState.image) &&
    Boolean(frtContentState.logoImage);

  frtContentUI.save.disabled = busy || !imageReady;

  frtContentUI.publish.disabled =
    busy ||
    !imageReady ||
    !frtRecordsState.owner ||
    frtRecordsState.owner === 'guest';
}

function frtStatsEditingIsReady() {
  return (
    frtContentIsCurrent(frtContentState.session) &&
    Boolean(frtContentState.image) &&
    !frtContentUI.controls.disabled
  );
}

function frtContentPointerPosition(event) {
  const canvas = frtContentUI.canvas;
  const rect = canvas.getBoundingClientRect();

  if (rect.width <= 0 || rect.height <= 0) {
    return null;
  }

  return {
    x: (event.clientX - rect.left) * canvas.width / rect.width,
    y: (event.clientY - rect.top) * canvas.height / rect.height
  };
}

/* 화면에 그린 순서의 위쪽부터 터치한 요소 확인 */
function frtFindContentElement(point) {
  const elements = [
    ['logo', frtContentState.logoBounds],
    ['stats', frtContentState.statsBounds],
    ['route', frtContentState.routeBounds]
  ];

  const found = elements.find(function (entry) {
    const bounds = entry[1];

    return (
      bounds &&
      point.x >= bounds.left &&
      point.x <= bounds.right &&
      point.y >= bounds.top &&
      point.y <= bounds.bottom
    );
  });

  return found ? found[0] : null;
}

/* 포인터 수가 바뀌면 현재 위치에서 제스처를 다시 시작 */
function frtResetContentGesture(drag) {
  const points = Array.from(drag.points.values());
  const layout = frtSelectedContentLayout();

  drag.startLayout = { ...layout };

  drag.startCenter = {
    x: points.reduce((sum, point) => sum + point.x, 0) /
      points.length,
    y: points.reduce((sum, point) => sum + point.y, 0) /
      points.length
  };

  drag.startDistance = points.length === 2
    ? Math.hypot(
        points[1].x - points[0].x,
        points[1].y - points[0].y
      )
    : 0;
}

function frtStopContentDrag() {
  const drag = frtContentState.statsDrag;
  frtContentState.statsDrag = null;

  if (!drag) {
    return;
  }

  const canvas = frtContentUI.canvas;

  drag.points.forEach(function (_, pointerId) {
    if (canvas.hasPointerCapture(pointerId)) {
      canvas.releasePointerCapture(pointerId);
    }
  });
}

const frtGestureCanvas = frtContentUI.canvas;

if (frtGestureCanvas) {
  // 이미지 안에서는 브라우저 확대 대신 요소를 편집한다.
  frtGestureCanvas.style.touchAction = 'none';
  frtGestureCanvas.style.userSelect = 'none';
  frtGestureCanvas.style.webkitUserSelect = 'none';

  frtGestureCanvas.addEventListener('pointerdown', function (event) {
    if (
      !frtStatsEditingIsReady() ||
      frtContentState.saving ||
      frtContentState.publishing ||
      event.button !== 0
    ) {
      return;
    }

    const point = frtContentPointerPosition(event);

    if (!point) {
      return;
    }

    let drag = frtContentState.statsDrag;

    if (drag && drag.session !== frtContentState.session) {
      frtStopContentDrag();
      drag = null;
    }

    if (!drag) {
      const element = frtFindContentElement(point);

      if (!element) {
        return;
      }

      frtContentState.selectedElement = element;

      drag = {
         session: frtContentState.session,
         points: new Map(),
         tapEligible: element === 'logo' || element === 'stats',
         tapStartedAt: performance.now(),
         tapStartX: event.clientX,
         tapStartY: event.clientY
      };

      frtContentState.statsDrag = drag;
    }

    if (drag.points.size >= 2) {
      return;
    }

    event.preventDefault();
    // 두 번째 손가락이 닿으면 탭 동작을 취소한다.
    if (drag.points.size > 0) {
      drag.tapEligible = false;
    }
    drag.points.set(event.pointerId, point);
    frtGestureCanvas.setPointerCapture(event.pointerId);
    frtResetContentGesture(drag);
  });

  frtGestureCanvas.addEventListener('pointermove', function (event) {
    const drag = frtContentState.statsDrag;

    if (!drag || !drag.points.has(event.pointerId)) {
      return;
    }

    if (
      !frtStatsEditingIsReady() ||
      drag.session !== frtContentState.session ||
      frtContentState.saving ||
      frtContentState.publishing
    ) {
      frtStopContentDrag();
      return;
    }

    const point = frtContentPointerPosition(event);

    if (!point) {
      return;
    }

    event.preventDefault();
        // 시작점에서 8px를 넘게 움직이면 드래그로 처리한다.
    if (
      Math.hypot(
        event.clientX - drag.tapStartX,
        event.clientY - drag.tapStartY
      ) > 8
    ) {
      drag.tapEligible = false;
    } else if (
      drag.tapEligible &&
      frtContentState.selectedElement === 'stats'
    ) {
      // 짧게 탭하는 동안 기록 문구가 손끝을 따라 밀리지 않게 한다.
      return;
    }

    drag.points.set(event.pointerId, point);

    const points = Array.from(drag.points.values());
    const center = {
      x: points.reduce((sum, item) => sum + item.x, 0) /
        points.length,
      y: points.reduce((sum, item) => sum + item.y, 0) /
        points.length
    };

    const layout = frtSelectedContentLayout();
    const start = drag.startLayout;
    let ratio = 1;

    if (points.length === 2) {
      const distance = Math.hypot(
        points[1].x - points[0].x,
        points[1].y - points[0].y
      );

      if (drag.startDistance < 1) {
        frtResetContentGesture(drag);
        return;
      }

      layout.scale = Math.max(
        0.3,
        Math.min(2, start.scale * distance / drag.startDistance)
      );

      ratio = layout.scale / start.scale;
    }

    // 두 손가락의 중심을 기준으로 확대·축소하고 이동한다.
    const canvas = frtGestureCanvas;

    layout.x = Math.max(0, Math.min(1,
      (
        center.x +
        (start.x * canvas.width - drag.startCenter.x) * ratio
      ) / canvas.width
    ));

    layout.y = Math.max(0, Math.min(1,
      (
        center.y +
        (start.y * canvas.height - drag.startCenter.y) * ratio
      ) / canvas.height
    ));

    frtDrawContentPreview();
  });

  function frtFinishContentPointer(event) {
    const drag = frtContentState.statsDrag;

    if (!drag || !drag.points.has(event.pointerId)) {
      return;
    }

    if (event.type === 'pointercancel') {
      frtStopContentDrag();
      return;
    }

        const isTap =
      event.type === 'pointerup' &&
      drag.tapEligible &&
      drag.points.size === 1 &&
      frtContentIsCurrent(drag.session) &&
      !frtContentState.saving &&
      !frtContentState.publishing &&
      performance.now() - drag.tapStartedAt <= 350 &&
      Math.hypot(
        event.clientX - drag.tapStartX,
        event.clientY - drag.tapStartY
      ) <= 8;

    if (isTap) {
      if (frtContentState.selectedElement === 'stats') {
        frtContentState.statsMoodOnly = !frtContentState.statsMoodOnly;
      } else {
        frtContentState.logoTextWhite = !frtContentState.logoTextWhite;
      }

      frtDrawContentPreview();
    }

    drag.points.delete(event.pointerId);

    if (frtGestureCanvas.hasPointerCapture(event.pointerId)) {
      frtGestureCanvas.releasePointerCapture(event.pointerId);
    }

    if (drag.points.size === 0) {
      frtContentState.statsDrag = null;
    } else {
      frtResetContentGesture(drag);
    }
  }

  ['pointerup', 'pointercancel', 'lostpointercapture']
    .forEach(function (eventName) {
      frtGestureCanvas.addEventListener(
        eventName,
        frtFinishContentPointer
      );
    });
}
 /* 편집한 콘텐츠를 PNG 이미지로 저장 */
async function frtSaveContentImage() {
  if (
    !frtStatsEditingIsReady() ||
    frtContentState.saving ||
    frtContentState.publishing ||
    !frtContentState.logoImage
  ) {
    return false;
  }

  const session = frtContentState.session;
  const imageRequest = frtContentState.imageRequest;

  const isCurrent = function () {
    return (
      frtContentIsCurrent(session) &&
      frtContentState.imageRequest === imageRequest
    );
  };

  frtContentState.saving = true;
  frtEnableStatsEditing();
  frtContentUI.status.textContent =
    '저장할 이미지를 만들고 있어요.';

  try {
    frtStopContentDrag();

    // 현재 위치와 크기를 최종 이미지에 반영한다.
    frtDrawContentPreview();

    const blob = await new Promise(function (resolve, reject) {
      frtContentUI.canvas.toBlob(function (result) {
        if (result) {
          resolve(result);
        } else {
          reject(new Error('PNG 이미지를 만들지 못했습니다.'));
        }
      }, 'image/png');
    });

    // 이미지 생성 중 화면이나 계정, 사진이 바뀌면 중단한다.
    if (!isCurrent()) {
      return;
    }

    const now = new Date();

    const pad = function (value) {
      return String(value).padStart(2, '0');
    };

    const date =
      `${now.getFullYear()}` +
      `${pad(now.getMonth() + 1)}` +
      `${pad(now.getDate())}`;

    const time =
      `${pad(now.getHours())}` +
      `${pad(now.getMinutes())}` +
      `${pad(now.getSeconds())}`;

    const filename = `FreeRunTrip-${date}-${time}.png`;
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');

    link.href = url;
    link.download = filename;
    link.style.display = 'none';

    document.body.appendChild(link);

    try {
      link.click();
    } finally {
      link.remove();

      // 브라우저가 다운로드를 시작할 시간을 확보한다.
      window.setTimeout(function () {
        URL.revokeObjectURL(url);
      }, 60000);
    }

    frtContentUI.status.textContent =
      '이미지 다운로드를 요청했어요. 브라우저의 다운로드 목록을 확인해 주세요.';

    // 다운로드 요청 후 현재 편집 화면인지 확인
    return isCurrent();

  } catch (error) {
    console.error('콘텐츠 이미지 저장 실패:', error);

    if (isCurrent()) {
      frtContentUI.status.textContent =
        '이미지를 저장하지 못했어요. 다시 시도해 주세요.';
    }
  } finally {
    // 새로 연 편집 화면의 상태는 변경하지 않는다.
    if (frtContentState.session === session) {
      frtContentState.saving = false;

      if (frtContentIsCurrent(session)) {
        frtEnableStatsEditing();
      }
    }
  }
}

frtContentUI.save?.addEventListener(
  'click',
  frtSaveContentImage
);
/* 프로필 피드의 편집 이미지 불러오기 */
// STEP 8-5-2-2 프로필 사진 화면 표시 전 준비 지원
function frtLoadPublishedContentImages(container, preparing = null) {
  const owner = frtRecordsState.owner;
  const epoch = frtRecordsState.epoch;

  container
    .querySelectorAll('img[data-frt-content-photo]')
    .forEach(function (image) {
      void loadImage();

      async function loadImage() {
        const isCurrent = function () {
          return (
            (preparing ? preparing() : image.isConnected) &&
            frtRecordsState.owner === owner &&
            frtRecordsState.epoch === epoch
          );
        };

        try {
          const photoId = decodeURIComponent(
            image.dataset.frtContentPhoto
          );

          const photos = await getRunTripPhotosByIds(
            [photoId],
            owner
          );

          if (!isCurrent()) {
            return;
          }

          const source = photos[0]?.dataUrl;

          if (
            typeof source !== 'string' ||
            !/^data:image\/(png|jpeg);base64,/.test(source)
          ) {
            throw new Error('게시 이미지를 찾지 못했습니다.');
          }

          image.alt = '편집한 러닝 콘텐츠';
          image.src = source;
        } catch (error) {
          console.error('게시 이미지 조회 실패:', error);

          if (isCurrent()) {
            // STEP 8-5-2-2 사진 준비 실패 시 대기 종료
            if (preparing) {
              image.dispatchEvent(new Event('error'));
            }

            image.alt =
              '게시 이미지를 불러오지 못했어요. 잠시 후 다시 확인해 주세요.';
          }
        }
      }
    });
}

/* 연결되지 못한 게시 이미지 정리 */
async function frtRemoveUnusedContentPhoto(photoId, owner) {
  let database = null;

  try {
    database = await openRunTripPhotoDatabase(owner);

    await new Promise(function (resolve, reject) {
      const transaction = database.transaction(
        RUNTRIP_PHOTO_STORE_NAME,
        'readwrite'
      );

      transaction
        .objectStore(RUNTRIP_PHOTO_STORE_NAME)
        .delete(photoId);

      transaction.oncomplete = function () {
        resolve();
      };

      transaction.onerror = function () {
        reject(transaction.error);
      };

      transaction.onabort = function () {
        reject(
          transaction.error ||
          new Error('게시 이미지 정리가 중단됐습니다.')
        );
      };
    });
  } catch (error) {
    console.warn('미연결 게시 이미지 정리 실패:', error);
  } finally {
    database?.close();
  }
}

/* 게시하기 버튼 연속 터치 방지 타이머 */
let frtPublishUnlockTimer;
/* STEP 4-1 게시물 앨범 사진 선택 */
const frtPostInput = document.getElementById('frtPostAlbumInput');
const frtPostButton = document.getElementById('frtPostAlbumBtn');
const frtAlbumFiles = [];
let frtPickSession;
/* STEP 4-4 게시물 사진 순서 변경 */
let frtRecordIndex = 0;

function frtMovePhoto(from, to) {
  // STEP 3R 게시물 수정 모드 사진 순서 변경
  if (frtPostEdit) {
    const edit = frtPostEdit;
    const photos = edit.photos;

    if (
      !frtEditActive(edit) ||
      edit.target ||
      from === to ||
      from < 0 ||
      to < 0 ||
      from >= photos.length ||
      to >= photos.length
    ) {
      return;
    }

    const [moved] = photos.splice(from, 1);

    photos.splice(to, 0, moved);

    frtRenderExisting(edit);

    return;
  }

  const total = frtAlbumFiles.length + 1;

  if (
    from === to ||
    from < 0 ||
    to < 0 ||
    from >= total ||
    to >= total ||
    frtContentState.publishing
  ) {
    return;
  }

  // null은 편집한 기록 사진을 나타낸다.
  const order = [...frtAlbumFiles];

  order.splice(frtRecordIndex, 0, null);

  const [photo] = order.splice(from, 1);

  order.splice(to, 0, photo);

  frtRecordIndex = order.indexOf(null);

  frtAlbumFiles.splice(
    0,
    frtAlbumFiles.length,
    ...order.filter(x => x !== null)
  );

  frtRenderPostPhotos();

  frtContentUI.status.textContent =
    `사진을 ${to + 1}번째로 옮겼어요.`;
}

function frtAddMoveButtons(list, record) {
  if (record) {
    record.dataset.record = 'true';
    record.querySelector('.frt-move')?.remove();
  }

  let hint = document.getElementById('frtOrderHint');

  if (!hint) {
    hint = document.createElement('p');
    hint.id = 'frtOrderHint';
    hint.textContent =
      '사진을 길게 눌러 순서를 변경할 수 있어요.';

    list.after(hint);
  }

  // STEP 3R 신규 게시 및 기존 게시물 수정 공통 처리
  hint.hidden = list.children.length < 2;

  if (hint.hidden) {
    if (record) {
      frtRecordIndex = 0;
    }

    return;
  }

  // 신규 게시물의 기록 사진 위치 복원
  if (record) {
    list.insertBefore(
      record,
      list.children[frtRecordIndex + 1] || null
    );
  }

  // 키보드 및 화면 읽기 접근성 유지
  Array.from(list.children).forEach((item, pos) => {
    item.querySelector('img').draggable = false;

    const bar = document.createElement('div');
    bar.className = 'frt-move';

    for (const step of [-1, 1]) {
      const to = pos + step;
      const btn = document.createElement('button');

      btn.type = 'button';
      btn.textContent = step < 0 ? '←' : '→';

      btn.disabled =
        to < 0 || to >= list.children.length;

      const name =
        item === record ? '기록 사진' : '사진';

      btn.setAttribute(
        'aria-label',
        `${pos + 1}번째 ${name} ${step < 0 ? '왼쪽' : '오른쪽'}으로 이동`
      );

      btn.addEventListener('click', () => {
        if (
          btn.disabled ||
          !list.contains(btn) ||
          frtContentState.publishing
        ) {
          return;
        }

        frtMovePhoto(pos, to);

        const moved = list.children[to];

        const buttons =
          moved.querySelectorAll('.frt-move button');

        const next = step < 0 ? 0 : 1;

        buttons[
          buttons[next].disabled ? 1 - next : next
        ].focus();

        moved.scrollIntoView({
          block: 'nearest',
          inline: 'nearest'
        });
      });

      bar.appendChild(btn);
    }

    item.appendChild(bar);
  });
}

/* 사진 길게 누르기 및 드래그 */
(() => {
  const list =
    document.getElementById('frtPostPhotoList');

  let drag = null;
  let suppressClick = false;

  function valid(d) {
    return (
      frtContentIsCurrent(d.session) &&
      !frtContentState.publishing &&
      frtContentUI.editor.classList.contains('frt-writing') &&
      d.items.length === list.children.length &&
      d.items.every(
        (item, i) => list.children[i] === item
      )
    );
  }

  // 드래그 종료 또는 취소
  function finish(commit = false) {
    const d = drag;

    if (!d) return;

    drag = null;

    clearTimeout(d.timer);

    if (!d.active) return;

    cancelAnimationFrame(d.frame);

    list.classList.remove('frt-sorting');

    for (const item of d.items) {
      item.classList.remove('frt-lifted');
      item.style.removeProperty('transform');
    }

    suppressClick = true;

    if (
      !commit ||
      !valid(d) ||
      d.to === d.from
    ) {
      return;
    }

    frtMovePhoto(d.from, d.to);

    list.children[d.to].scrollIntoView({
      block: 'nearest',
      inline: 'nearest'
    });
  }

  // 드래그 중 사진 위치 계산
  function draw(d) {
    if (!valid(d)) return finish();

    const box = list.getBoundingClientRect();
    const edge = Math.min(40, box.width / 5);

    const speed =
      d.x < box.left + edge
        ? -1
        : d.x > box.right - edge
          ? 1
          : 0;

    // 가장자리 자동 스크롤
    if (Math.abs(d.x - d.startX) > 8) {
      list.scrollLeft += speed * 5;
    }

    const dx =
      d.x - d.startX +
      list.scrollLeft - d.left;

    const last = d.items.length - 1;

    const offset = Math.max(
      -d.from * d.pitch,
      Math.min(
        (last - d.from) * d.pitch,
        dx
      )
    );

    d.to =
      d.from + Math.round(offset / d.pitch);

    d.items.forEach((item, i) => {
      if (i === d.from) {
        item.style.transform =
          `translateX(${offset}px) scale(1.04)`;
      } else {
        const shift =
          i > d.from && i <= d.to
            ? -1
            : i < d.from && i >= d.to
              ? 1
              : 0;

        item.style.transform =
          `translateX(${shift * d.pitch}px)`;
      }
    });
  }

  function tick() {
    const d = drag;

    if (!d?.active) return;

    draw(d);

    if (drag === d) {
      d.frame = requestAnimationFrame(tick);
    }
  }

  // 사진 길게 누르기 시작
  function start(event, point, touch) {
    suppressClick = false;

    if (drag) finish();

    const item = event.target.closest(
      '.frt-post-photo-item'
    );

    if (
      !item ||
      event.target.closest('button') ||
      list.children.length < 2
    ) {
      return;
    }

    const items = Array.from(list.children);
    const from = items.indexOf(item);

    if (from < 0) return;

    const d = {
      session: frtContentState.session,
      items,
      from,
      to: from,
      touch,
      x: point.clientX,
      startX: point.clientX,
      startY: point.clientY,
      left: list.scrollLeft,
      active: false
    };

    drag = d;

    // 0.35초 동안 길게 누르면 드래그 활성화
    d.timer = setTimeout(() => {
      if (drag !== d) return;

      if (
        !valid(d) ||
        Math.abs(list.scrollLeft - d.left) > 2
      ) {
        return finish();
      }

      d.pitch =
        items[1].offsetLeft -
        items[0].offsetLeft;

      if (d.pitch <= 0) return finish();

      d.active = true;

      list.classList.add('frt-sorting');
      item.classList.add('frt-lifted');

      tick();
    }, 350);
  }

  // 손가락 또는 마우스 이동
  function move(event, point) {
    const d = drag;

    if (!d) return;

    if (!d.active) {
      if (
        Math.hypot(
          point.clientX - d.startX,
          point.clientY - d.startY
        ) > 8
      ) {
        finish();
      }

      return;
    }

    if (!event.cancelable) return finish();

    event.preventDefault();

    d.x = point.clientX;

    draw(d);
  }

  // 스마트폰 터치 시작
  list.addEventListener('touchstart', e => {
    if (e.touches.length !== 1) {
      return finish();
    }

    start(e, e.touches[0], true);
  }, { passive: true });

  // 스마트폰 터치 이동
  list.addEventListener('touchmove', e => {
    if (!drag?.touch) return;

    if (e.touches.length !== 1) {
      return finish();
    }

    move(e, e.touches[0]);
  }, { passive: false });

  // 스마트폰 터치 종료
  list.addEventListener('touchend', e => {
    if (!drag?.touch) return;

    if (drag.active && e.cancelable) {
      e.preventDefault();
    }

    finish(e.touches.length === 0);
  }, { passive: false });

  list.addEventListener('touchcancel', () => {
    finish();
  });

  // PC 마우스 드래그
  list.addEventListener('mousedown', e => {
    if (
      e.button === 0 &&
      !drag &&
      !e.sourceCapabilities?.firesTouchEvents
    ) {
      start(e, e, false);
    }
  });

  window.addEventListener('mousemove', e => {
    if (drag && !drag.touch) {
      move(e, e);
    }
  });

  window.addEventListener('mouseup', e => {
    if (drag && !drag.touch) {
      finish(e.button === 0);
    }
  });

  // 이미지 기본 메뉴 방지
  list.addEventListener('contextmenu', e => {
    if (
      e.target.closest('.frt-post-photo-item') &&
      !e.target.closest('button')
    ) {
      e.preventDefault();
    }
  });

  // 드래그 직후 잘못된 클릭 방지
  list.addEventListener('click', e => {
    if (suppressClick && e.detail) {
      e.preventDefault();
      e.stopImmediatePropagation();
      suppressClick = false;
    }
  }, true);

  // 화면 전환 시 드래그 취소
  window.addEventListener('blur', () => {
    finish();
  });

  document.addEventListener('visibilitychange', () => {
    finish();
  });

  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
      finish();
    }
  });
})();
/* STEP 4-2 게시물 사진 목록 표시 */
function frtRenderPostPhotos() {
  const list = document.getElementById('frtPostPhotoList');
  const count = document.getElementById('frtPostPhotoCount');
  const record =
    list.querySelector('[data-record]') ||
    list.firstElementChild;

  if (!record) return;

  // 편집한 기록 사진 유지
  list.replaceChildren(record);

  // 앨범에서 선택한 사진 표시
  frtAlbumFiles.forEach((file, index) => {
    const item = document.createElement('div');
    item.className = 'frt-post-photo-item';

    const image = new Image();
    image.alt = `앨범 사진 ${index + 1}`;

    const url = URL.createObjectURL(file);

    image.onload = () => URL.revokeObjectURL(url);

    image.onerror = () => {
      URL.revokeObjectURL(url);
      image.alt = '사진을 열 수 없어요';
    };

    image.src = url;

    item.appendChild(image);
        // STEP 4-3 추가 사진 삭제 버튼
    const removeBtn = document.createElement('button');
    removeBtn.type = 'button';
    removeBtn.className = 'frt-post-photo-remove';
    removeBtn.textContent = '×';
    removeBtn.setAttribute(
      'aria-label',
      `앨범 사진 ${index + 1} 삭제`
    );

    removeBtn.addEventListener('click', () => {
      if (frtContentState.publishing || !list.contains(item)) {
        return;
      }

      if (index < frtRecordIndex) {
        frtRecordIndex--;
      }
      frtAlbumFiles.splice(index, 1);
      frtRenderPostPhotos();

      frtContentUI.status.textContent =
        `사진 한 장을 뺐어요. 현재 총 ${frtAlbumFiles.length + 1}장이에요.`;
    });

    item.appendChild(removeBtn);
    list.appendChild(item);
  });

  // 전체 사진 개수 표시
  count.textContent = `${1 + frtAlbumFiles.length} / 7장`;

  // 최대 개수 도달 시 앨범 버튼 비활성화
  frtPostButton.disabled = frtAlbumFiles.length >= 6;
  frtAddMoveButtons(list, record);
}

// 앨범에서 선택 버튼
frtPostButton.addEventListener('click', () => {
  if (frtContentState.publishing) return;

  frtPickSession = frtContentState.session;
  frtPostInput.click();
});

// 여러 장 사진 선택
frtPostInput.addEventListener('change', () => {
  const files = Array.from(frtPostInput.files);
  frtPostInput.value = '';

  if (
    !files.length ||
    !frtContentIsCurrent(frtPickSession) ||
    !frtContentUI.editor.classList.contains('frt-writing') ||
    frtContentState.publishing
  ) {
    return;
  }

  // STEP 3R 기존 게시물에 앨범 사진 추가
  if (frtPostEdit) {
    return frtAddExisting(files);
  }

  // 기록 사진 1장과 추가 사진 최대 6장
  const remaining = 6 - frtAlbumFiles.length;

  if (files.length > remaining) {
    frtContentUI.status.textContent = remaining
      ? `사진을 ${remaining}장까지 더 선택할 수 있어요. 다시 선택해 주세요.`
      : '기록 사진을 포함해 최대 7장까지 선택할 수 있어요.';
    return;
  }

  frtAlbumFiles.push(...files);
  frtRenderPostPhotos();

  frtContentUI.status.textContent =
    `기록 사진을 포함해 총 ${frtAlbumFiles.length + 1}장을 선택했어요.`;
});

/* 사진 편집 화면과 게시글 작성 화면 전환 */
function frtSetWriting(writing) {
  frtContentState.lastPublishedDraft = null;
  window.clearTimeout(frtPublishUnlockTimer);
  const {
    editor,
    close,
    canvas,
    publish
  } = frtContentUI;

  // 화면 전환
  editor.classList.toggle('frt-writing', writing);

  // 게시글 작성 중 사진 편집 방지
  canvas.inert = writing;
    // STEP 3-3 게시글 작성용 기록 사진
  const list = document.getElementById('frtPostPhotoList');
  const count = document.getElementById('frtPostPhotoCount');

  list.replaceChildren();
  count.textContent = '';

  if (writing) {
    const thumb = document.createElement('canvas');
    thumb.width = 192;
    thumb.height = Math.round(192 * canvas.height / canvas.width);
    const ctx = thumb.getContext('2d');

    if (ctx) {
      ctx.drawImage(canvas, 0, 0, thumb.width, thumb.height);

      const item = document.createElement('div');
      item.className = 'frt-post-photo-item';

      const image = document.createElement('img');
      image.alt = '편집한 기록 사진';
      image.src = thumb.toDataURL('image/png');

      item.appendChild(image);
      list.appendChild(item);
      frtRenderPostPhotos();
    }
  }

  // 하단 버튼 이름 변경
  publish.textContent = writing
    ? '게시하기'
    : '다음';

  // 상단 제목 변경
  document.getElementById(
    'frtContentEditorTitle'
  ).textContent = writing
    ? '게시글 작성'
    : '공유하기';

  // 뒤로가기 버튼 접근성 이름 변경
  close.setAttribute(
    'aria-label',
    writing
      ? '사진 편집으로 돌아가기'
      : '상세 기록으로 돌아가기'
  );

  // 화면 상단으로 이동
  editor.scrollTop = 0;

  close.focus({
    preventScroll: true
  });
}
// STEP 6-4-1 게시 정보 변경 여부 확인
function frtPostStamp(record) {
  return JSON.stringify([
    record?.publishedContentPhotoId,
    record?.publishedCaption,
    record?.publishedAt
  ]);
}

// STEP 6-4-1 운동 기록을 유지하고 게시 정보만 제거
async function frtClearPublishedRecord(owner, epoch, recordId, stamp) {
  const current = () =>
    frtRecordsState.ready &&
    frtRecordsState.owner === owner &&
    frtRecordsState.epoch === epoch;

  if (!owner || owner === 'guest' || recordId == null || !current()) {
    return false;
  }

  const matches = row => String(row.id) === String(recordId);

  const result = await frtSaveRecordChange(owner, epoch, records => {
    const item = records.find(matches);

    if (!item) return records;

    // 삭제 처리 중 새로운 게시 정보가 저장된 경우 보호
    if (frtPostStamp(item) !== stamp) {
      throw new Error('기기에 저장된 게시 정보가 변경됐어요.');
    }

    delete item.publishedContentPhotoId;
    delete item.publishedCaption;

    // STEP 5-7-7-3 게시물 편집 설정 정리
    delete item.publishedPhotoSettings;

    delete item.publishedAt;

    return records;
  });

  if (!result.success) {
    throw result.error || new Error('게시 정보 정리 실패');
  }

  if (!result.current || !current()) return false;

  runRecords = result.records;

  if (selectedDetailRecord && matches(selectedDetailRecord)) {
    selectedDetailRecord = runRecords.find(matches) || null;
  }

  return true;
}
// STEP 6-5-31-6-9 게시 기록 공통 저장 함수
async function frtSavePublishedRecord(
  owner,
  epoch,
  recordId,
  photoId,
  caption,
  photoSettings = null
) {
  const result = await frtSaveRecordChange(
    owner,
    epoch,
    records => {
      const item = records.find(
        row => String(row.id) === recordId
      );

      if (!item) {
        throw new Error(
          '게시할 기록이 삭제되었습니다.'
        );
      }

      item.publishedContentPhotoId = photoId;
      item.publishedCaption = caption;

      // STEP 5-7-7-3 게시물 편집 설정 저장
      if (photoSettings) {
        item.publishedPhotoSettings = photoSettings;
      } else {
        delete item.publishedPhotoSettings;
      }

      item.publishedAt = Date.now();

      return records;
    }
  );

  if (!result.success) {
    throw result.error ||
      new Error('게시 정보 저장 실패');
  }

  return {
    ...result,
    current: result.current &&
      frtRecordsState.owner === owner &&
      frtRecordsState.epoch === epoch
  };
}

/* 편집한 이미지를 내 기록 프로필 피드에 게시 */
async function frtPublishContentImage() {
  if (
    !frtStatsEditingIsReady() ||
    frtContentState.saving ||
    frtContentState.publishing ||
    !frtContentState.logoImage ||
    !frtRecordsState.owner ||
    frtRecordsState.owner === 'guest'
  ) {
    return;
  }

  const session = frtContentState.session;
  const owner = frtRecordsState.owner;
  const imageRequest = frtContentState.imageRequest;
  const recordId = String(frtContentState.record.id);
  const caption = document
    .getElementById('frtContentCaption')
    .value
    .trim()
    .slice(0, 2200);
  const isCurrent = function () {
    return (
      frtContentIsCurrent(session) &&
      frtContentState.imageRequest === imageRequest
    );
  };

  let photoId = null;
  let linked = false;

  frtContentState.publishing = true;
  frtEnableStatsEditing();

  frtContentUI.status.textContent =
    '편집한 이미지를 게시하고 있어요.';

  try {
    frtStopContentDrag();
    frtDrawContentPreview();

    // 현재 편집 결과를 한 장의 이미지로 고정한다.
    const dataUrl =
      frtContentUI.canvas.toDataURL('image/png');

    photoId = `content-${crypto.randomUUID()}`;

    // 원본 사진과 별도로 계정별 사진 저장소에 보관한다.
    await frtStoreRemotePhotos(
      [{
        id: photoId,
        recordId: recordId,
        source: 'published-content',
        capturedAt: new Date().toISOString(),
        mimeType: 'image/png',
        dataUrl: dataUrl
      }],
      owner
    );

    if (!isCurrent()) {
      return;
    }

   // STEP 6-5-31-6-9 단일 사진 게시 기록 연결
    const result = await frtSavePublishedRecord(
      owner,
      frtContentState.epoch,
      recordId,
      photoId,
      caption
    );

    linked = true;

    if (!result.current) return;

    runRecords = result.records;

    if (!isCurrent()) return;

    if (String(selectedDetailRecord?.id) === recordId) {
      selectedDetailRecord = runRecords.find(function (item) {
        return String(item.id) === recordId;
      });
    }

    renderRunRecords();
    renderRecordProfileFeed();

    try {
  await window.frtSocialPublish({
    recordId: recordId,
    dataUrl: dataUrl,
    caption: caption,
    owner: owner
  });

  if (isCurrent()) {
    frtContentUI.status.textContent =
      '게시했어요. 로그인한 다른 사용자도 좋아요와 댓글을 남길 수 있어요.';
  }
} catch (socialError) {
  console.error('공유 게시 실패:', socialError);

  if (isCurrent()) {
    frtContentUI.status.textContent =
      '내 기록에는 저장했지만 공유 게시에 실패했어요. 잠시 후 게시 버튼을 다시 눌러주세요.';
  }
}
  } catch (error) {
    console.error('콘텐츠 게시 실패:', error);

    if (isCurrent()) {
      frtContentUI.status.textContent =
        '게시하지 못했어요. 잠시 후 다시 시도해 주세요.';
    }
  } finally {
    if (frtContentState.session === session) {
      frtContentState.publishing = false;

      if (frtContentIsCurrent(session)) {
        frtEnableStatsEditing();
      }
    }

    if (photoId && !linked) {
      await frtRemoveUnusedContentPhoto(photoId, owner);
    }
  }
}

/* STEP 5-4 게시물 공개 범위 선택 */
/* STEP 6-1 게시할 사진 순서와 공개 범위 확정 */
function frtBuildPostDraft(visibility) {
  if (visibility !== 'public' && visibility !== 'private') {
    throw new Error('공개 범위를 다시 선택해 주세요.');
  }

  const { session, record, owner, imageRequest } =
    frtContentState;

  if (
    !frtContentIsCurrent(session) ||
    !frtContentUI.editor.classList.contains('frt-writing') ||
    !owner ||
    owner === 'guest' ||
    record?.id == null
  ) {
    throw new Error(
      '로그인과 작성 중인 기록을 확인해 주세요.'
    );
  }

  const photos = frtAlbumFiles.map(file => ({
    kind: 'album',
    file
  }));

  if (
    photos.length > 6 ||
    !Number.isInteger(frtRecordIndex) ||
    frtRecordIndex < 0 ||
    frtRecordIndex > photos.length
  ) {
    throw new Error(
      '사진 개수와 순서를 다시 확인해 주세요.'
    );
  }

  // 기록 사진을 사용자가 지정한 위치에 삽입
  photos.splice(frtRecordIndex, 0, {
    kind: 'record'
  });

  return {
    session,
    imageRequest,
    owner,
    recordId: String(record.id),
    visibility,

    // STEP 5-7-7-3 현재 편집 설정 수집
    photoSettings: frtCapturePhotoSettings(),

    caption: document.getElementById('frtContentCaption')
      .value.trim().slice(0, 2200),
    photos
  };
}
/* STEP 6-2 게시 사진 변환 및 계정별 임시 저장 */
async function frtStagePostPhotos(draft) {
  const {
    session,
    owner,
    recordId,
    imageRequest,
    photos
  } = draft;

  function checkCurrent() {
    if (
      !frtContentIsCurrent(session) ||
      frtContentState.owner !== owner ||
      frtContentState.imageRequest !== imageRequest ||
      String(frtContentState.record?.id) !== recordId ||
      !frtContentUI.editor.classList.contains('frt-writing')
    ) {
      throw new Error(
        '작성 중인 기록이나 계정이 변경됐어요.'
      );
    }
  }

  checkCurrent();

  if (
    !frtContentState.image ||
    !frtContentState.logoImage
  ) {
    throw new Error(
      '기록 사진을 다시 확인해 주세요.'
    );
  }

  const recordImage =
    frtContentUI.canvas.toDataURL('image/png');

  const entries = [];

  for (const photo of photos) {
    const isRecord = photo.kind === 'record';

    const dataUrl = isRecord
      ? recordImage
      : await compressRunPhoto(photo.file);

    checkCurrent();

    const mimeType = isRecord
      ? 'image/png'
      : 'image/jpeg';

    if (
      !dataUrl.startsWith(
        'data:' + mimeType + ';base64,'
      )
    ) {
      throw new Error(
        '사진을 변환하지 못했어요.'
      );
    }

    entries.push({
      id: 'content-' + crypto.randomUUID(),
      recordId,
      source: 'published-content',
      capturedAt: new Date().toISOString(),
      mimeType,
      dataUrl
    });
  }

  await frtStoreRemotePhotos(entries, owner);

  try {
    checkCurrent();
  } catch (error) {
    await Promise.all(
      entries.map(entry =>
        frtRemoveUnusedContentPhoto(entry.id, owner)
      )
    );

    throw error;
  }

  return entries;
}
const frtVisibilityDialog = document.getElementById(
  'frtVisibilityDialog'
);

const frtVisibilityPublicBtn = document.getElementById(
  'frtVisibilityPublicBtn'
);

const frtVisibilityPrivateBtn = document.getElementById(
  'frtVisibilityPrivateBtn'
);

const frtVisibilityCancelBtn = document.getElementById(
  'frtVisibilityCancelBtn'
);

// STEP 6-4-3 공개·비공개 선택 후 실제 게시
async function frtSelectVisibility(visibility) {
  // STEP 5-3 기존 게시물 실제 수정 저장
  if (frtPostEdit) {
    return frtSaveExisting(visibility);
  }

  const state = frtContentState;
  const session = state.session;
  const caption = document.getElementById('frtContentCaption');
  const status = frtContentUI.status;

  if (
    !frtVisibilityDialog?.open ||
    state.saving ||
    state.publishing ||
    !frtContentIsCurrent(session) ||
    !frtContentUI.editor.classList.contains('frt-writing')
  ) {
    return;
  }

  frtVisibilityDialog.close(visibility);

  if (typeof window.frtSocialPublishPost !== 'function') {
    status.textContent =
      '게시 기능을 불러오지 못했어요. 새로고침해 주세요.';
    return;
  }

  let draft;
  let entries = [];
  let linked = false;
  let posted = false;

  state.publishing = true;
  caption.readOnly = true;
  frtEnableStatsEditing();

  try {
    draft = frtBuildPostDraft(visibility);
        // STEP 6-4-4 동일한 내용의 중복 게시 방지
    const last = state.lastPublishedDraft;

    if (
      last &&
      last.session === draft.session &&
      last.owner === draft.owner &&
      last.recordId === draft.recordId &&
      last.imageRequest === draft.imageRequest &&
      last.visibility === draft.visibility &&
      last.caption === draft.caption &&
      last.photos.length === draft.photos.length &&
      last.photos.every((photo, i) =>
        photo.kind === draft.photos[i].kind &&
        photo.file === draft.photos[i].file
      )
    ) {
      status.textContent =
        '같은 내용과 공개 범위로 이미 게시했어요.';
      return;
    }

    const { recordId } = draft;

    const matches = item =>
      String(item.id) === recordId;

    status.textContent = '사진을 준비하고 있어요.';

    entries = await frtStagePostPhotos(draft);

    if (
      !frtContentIsCurrent(session) ||
      !runRecords.some(matches)
    ) {
      throw new Error('게시할 기록을 확인할 수 없어요.');
    }

    status.textContent = '게시하고 있어요.';

    state.lastPublishedDraft = null;
    await window.frtSocialPublishPost(draft, entries);

    posted = true;

    if (!frtContentIsCurrent(session)) {
      return;
    }

    state.lastPublishedDraft = draft;

    // STEP 6-5-31-6-9 다중 사진 게시 기록 연결
    // STEP 5-7-7-3 편집 설정 함께 저장
    const result = await frtSavePublishedRecord(
      draft.owner,
      state.epoch,
      recordId,
      entries[0].id,
      draft.caption,
      draft.photoSettings
    );

    linked = true;

    if (!result.current) return;

    runRecords = result.records;

    if (!frtContentIsCurrent(session)) return;

    if (String(selectedDetailRecord?.id) === recordId) {
      selectedDetailRecord = runRecords.find(matches);
    }

    renderRunRecords();
    renderRecordProfileFeed();

    status.textContent = visibility === 'private'
      ? '비공개로 게시했어요.'
      : '공개로 게시했어요.';

  } catch (error) {
    console.error('게시 처리 오류:', error);

    if (frtContentIsCurrent(session)) {
        if (!entries.length) {
        status.textContent =
          '사진과 게시 정보를 준비하지 못했어요. 다시 시도해 주세요.';
        return;
      }
      status.textContent = posted
        ? '게시는 완료됐지만 기기 기록이나 화면 갱신에 실패했어요.'
        : '게시 완료를 확인하지 못했어요. 프로필을 먼저 확인해 주세요.';
    }

  } finally {
    if (state.session === session) {
      state.publishing = false;

      if (frtContentIsCurrent(session)) {
        frtEnableStatsEditing();
      }
    }

    if (!state.publishing) {
      caption.readOnly = false;
    }

    await Promise.allSettled(
      entries.slice(linked ? 1 : 0).map(entry =>
        frtRemoveUnusedContentPhoto(
          entry.id,
          draft.owner
        )
      )
    );
  }
}

// 공개 버튼
frtVisibilityPublicBtn?.addEventListener(
  'click',
  function () {
    frtSelectVisibility('public');
  }
);

// 비공개 버튼
frtVisibilityPrivateBtn?.addEventListener(
  'click',
  function () {
    frtSelectVisibility('private');
  }
);

// 취소 버튼
frtVisibilityCancelBtn?.addEventListener(
  'click',
  function () {
    frtVisibilityDialog.close('cancel');
  }
);
/* 다음 버튼 및 게시하기 버튼 동작 구분 */
frtContentUI.publish?.addEventListener(
  'click',
  async function () {
    // STEP 4 사진 다시 편집 및 게시물 수정 완료
    if (frtPostEdit) {
      // 공유하기 화면에서 다음 버튼 선택
      if (frtPostEdit.target) {
        return frtApplyPhoto(frtPostEdit);
      }

      // 게시물 수정 화면에서 수정 완료 선택
      return frtEditVisibility();
    }

    if (
      frtContentState.saving ||
      frtContentState.publishing ||
      !frtStatsEditingIsReady()
    ) {
      return;
    }

    const writing =
      frtContentUI.editor.classList.contains(
        'frt-writing'
      );

        // STEP 5-3 게시물 공개 설정창 열기
    if (writing) {
      const dialog = document.getElementById(
        'frtVisibilityDialog'
      );

      if (!dialog || typeof dialog.showModal !== 'function') {
        frtContentUI.status.textContent =
          '공개 설정 창을 열 수 없어요.';
        return;
      }

      if (!dialog.open) {
        dialog.showModal();
      }

      return;
    }

        // STEP 1. 다운로드 없이 게시글 작성 화면으로 이동
    const session = frtContentState.session;

    if (
      !frtContentState.logoImage ||
      frtContentUI.publish.disabled
    ) {
      return;
    }

    // 현재 편집 상태 확정
    frtStopContentDrag();
    frtDrawContentPreview();

    frtContentUI.status.textContent = '';

    // 편집 결과를 유지한 상태로 다음 화면 이동
    frtSetWriting(true);

    // 화면 전환 직후 연속 터치로 인한 게시 방지
    frtContentUI.publish.disabled = true;

    frtPublishUnlockTimer = window.setTimeout(function () {
      if (
        frtContentIsCurrent(session) &&
        frtContentUI.editor.classList.contains('frt-writing')
      ) {
        frtEnableStatsEditing();
      }
    }, 700);
  }
);
/* 기록 프로필 전용: 브라우저 기본 뒤로가기 연결 */
(() => {
  const screen = document.getElementById('profileFeedScreen');
  if (!screen || window.frtProfileBackReady) return;
  window.frtProfileBackReady = true;

  const originalOpen = openAppPage;
  const key = 'frtProfileBackV1';
  const token = String(Date.now()) + Math.random();
  const backButtons = [
    '#backFromProfileFeedBtn',
    '#frtPublicProfile > .profile-feed-header > button',
    '#profileFeedScreen .frt-profile-list-bar > button',
    '#frtFollowBack'
  ].join(',');

  let armed = false;
  let waiting = false;
  let handling = false;
  let queuedPage = null;

  const visible = () => !screen.classList.contains('hidden');
  const running = () => isRunning || isRunTripFollowing;
  const searchVisible = () => {
    const page =
      document.getElementById('frtAccountSearchDialog');

    return Boolean(page && !page.hidden);
  };

  window.frtArmDetailBack = function () {
    if (armed || waiting || handling || running()) return;
    arm();
  };

  window.frtOpenProfileFromSearch = function () {
    if (waiting || running()) return false;

    // 검색에서 프로필을 열 때 기존 뒤로가기 이력을 유지한다.
    originalOpen('profile');

    if (visible() && !armed && !handling) {
      arm();
    }

    return visible();
  };
  function cleanState() {
    const state = { ...(history.state || {}) };
    delete state[key];
    return state;
  }

  function arm() {
    const base = cleanState();

    history.replaceState(
      { ...base, [key]: { token, guard: false } },
      ''
    );

    history.pushState(
      { ...base, [key]: { token, guard: true } },
      ''
    );

    armed = true;
  }

  function requestBack() {
    if (!armed || waiting || running()) return;

    waiting = true;
    history.back();
  }

  openAppPage = function (pageName) {
    if (running()) return;
    if (handling) return originalOpen(pageName);
    if (waiting) return;

    if (armed) {
      queuedPage = pageName;
      requestBack();
      return;
    }

    originalOpen(pageName);

    if (pageName === 'profile' && visible()) {
      arm();
    }
  };

  document.addEventListener('click', event => {
    if (handling) return;

    if (waiting && event.target.closest('button, a')) {
      event.preventDefault();
      event.stopImmediatePropagation();
      return;
    }

    if (
      !visible() ||
      !armed ||
      !event.target.closest(backButtons)
    ) {
      return;
    }

    event.preventDefault();
    event.stopImmediatePropagation();
    requestBack();
  }, true);

  window.addEventListener('popstate', () => {
    if (!armed && !waiting) {
      if (history.state?.[key]) {
        history.replaceState(cleanState(), '');
      }
      return;
    }

    armed = false;
    waiting = false;
    history.replaceState(cleanState(), '');
    handling = true;

    try {
      if (running()) return;

      if (queuedPage !== null) {
        const page = queuedPage;
        queuedPage = null;

        window.frtCloseAccountPage?.(true);
        window.frtCloseAccountSearch?.();
        originalOpen(page);
        return;
      }

      // 검색 페이지에서 뒤로가면 아래의 홈 화면으로 복귀한다.
      if (window.frtCloseAccountSearch?.()) {
        return;
      }

      if (!visible()) return;

      // 설정 페이지에서 뒤로가면 프로필로 복귀한다.
      if (window.frtCloseAccountPage?.()) {
        return;
      }

      // 열린 팔로워 등의 창부터 닫는다.
      const dialogs = [
        ...document.querySelectorAll('dialog[open]')
      ];

      if (dialogs.length) {
        dialogs[dialogs.length - 1].close();
        return;
      }

      // STEP 4 게시물 수정 및 사진 편집 뒤로가기
      if (frtPostEdit) {
        frtCloseContentEditor();
        return;
      }

      // 펼친 게시물은 사진 격자로 돌아간다.
      const collapse = screen.querySelector(
        '.frt-profile-list-bar > button'
      );

      if (collapse) {
        collapse.click();
        return;
      }

      // 검색한 계정의 프로필은 기존 검색 복귀 동작을 사용한다.
      const publicBack = screen.querySelector(
        '#frtPublicProfile > .profile-feed-header > button'
      );

      if (publicBack) {
        publicBack.click();
        return;
      }

      // 닫을 상세 화면이나 창이 없으면 현재 프로필 탭을 유지한다.
      return;
    } finally {
      handling = false;

      if (visible() || searchVisible() || running()) {
        arm();
      }
    }
  });

  // 프로필에서 새로고침한 경우 이전 임시 이력을 정리한다.
  if (history.state?.[key]?.guard && !running()) {
    waiting = true;
    history.back();
  } else if (history.state?.[key]) {
    history.replaceState(cleanState(), '');
  }
})();
// STEP 3R 기존 게시글 작성 화면에서 게시물 수정
let frtPostEdit = null;

// 현재 수정 중인 게시물 및 로그인 계정 확인
function frtEditActive(edit) {
  return (
    !!edit &&
    frtPostEdit === edit &&
    frtContentIsCurrent(edit.session) &&
    edit.draft.owner === frtRecordsState.owner
  );
}

// 기존 게시글 작성 페이지를 수정 모드로 열기
window.frtOpenExistingPost = function (
  draft,
  record,
  trigger
) {
  const s = frtContentState;
  const ui = frtContentUI;

  if (
    s.open ||
    s.publishing ||
    !frtRecordsState.ready ||
    !draft.owner ||
    draft.owner === 'guest' ||
    draft.owner !== frtRecordsState.owner ||
    !draft.postId ||
    !draft.photos.length ||
    draft.photos.length > 7 ||
    !['public', 'private'].includes(draft.visibility)
  ) {
    throw new Error(
      '로그인과 게시물 정보를 다시 확인해 주세요.'
    );
  }

  const item = record
    ? normalizeActivityRecord(record)
    : null;

  const caption =
    document.getElementById('frtContentCaption');

  const session = ++s.session;

  const edit = {
    session,
    draft,
    photos: draft.photos.slice(),
    trigger,
    thumbs: new Map(),
    visibility: draft.visibility,
    originalLabel: ui.canvas.getAttribute('aria-label')
  };

  frtPostEdit = edit;

  Object.assign(s, {
    open: true,
    saving: false,
    owner: draft.owner,
    epoch: frtRecordsState.epoch,
    record: item,
    image: null,
    statsDrag: null,
    previousFocus: trigger,
    previousOverflow: document.body.style.overflow
  });

  try {
    clearTimeout(frtPublishUnlockTimer);

    s.imageRequest++;

    frtAlbumFiles.length = 0;
    frtRecordIndex = 0;

    document.body.style.overflow = 'hidden';

    // 기존 게시글 작성 화면 사용
    ui.editor.classList.remove('hidden');
    ui.editor.classList.add('frt-writing');

    ui.canvas.inert = true;

    ui.canvas.setAttribute(
      'aria-label',
      '게시물 첫 사진 미리보기'
    );

    ui.canvas.classList.add('hidden');
    ui.hint.classList.add('hidden');

    ui.controls.disabled = true;
    ui.save.disabled = true;
    ui.publish.disabled = true;

    // 수정 모드 버튼 및 제목
    ui.publish.textContent = '수정 완료';

    ui.close.setAttribute(
      'aria-label',
      '게시물 상세로 돌아가기'
    );

    document.getElementById(
      'frtContentEditorTitle'
    ).textContent = '게시물 수정';

    // 기존 캡션 복원
    caption.readOnly = false;
    caption.value = draft.caption;

    edit.initialText = caption.value;

    // 기존 게시물 사진 복원
    frtRenderExisting(edit);

    ui.editor.scrollTop = 0;

    ui.close.focus({
      preventScroll: true
    });

  } catch (error) {
    frtExitExisting(true);
    throw error;
  }
};

// 사진 로딩 및 공개 범위 상태 확인
function frtEditStatus(edit) {
  // STEP 4 사진 다시 편집 중 상태 변경 방지
  if (!frtEditActive(edit) || edit.target) return;

  const ui = frtContentUI;
  const photos = edit.photos;

  const failed = photos.some(
    p => edit.thumbs.get(p)?.failed
  );

  const ready = photos.every(
    p => edit.thumbs.get(p)?.ready
  );

  ui.publish.disabled = !ready || failed;

  const scope =
    edit.visibility === 'private'
      ? '비공개'
      : '공개';

  ui.status.textContent = failed
    ? '불러오지 못한 사진이 있어요. 닫고 다시 시도해 주세요.'
    : !ready
      ? '사진을 불러오는 중이에요.'
      : '현재 ' + scope;
}

// 상단 큰 사진 미리보기
function frtEditCover(edit) {
  // STEP 4 사진 다시 편집 중 미리보기 변경 방지
  if (!frtEditActive(edit) || edit.target) return;

  const canvas = frtContentUI.canvas;

  const thumb =
    edit.thumbs.get(edit.photos[0]);

  canvas.classList.add('hidden');

  if (!thumb?.ready) return;

  const img = thumb.img;

  const ratio = Math.min(
    1,
    1600 / Math.max(
      img.naturalWidth,
      img.naturalHeight
    )
  );

  canvas.width = Math.max(
    1,
    Math.round(img.naturalWidth * ratio)
  );

  canvas.height = Math.max(
    1,
    Math.round(img.naturalHeight * ratio)
  );

  canvas.getContext('2d').drawImage(
    img,
    0,
    0,
    canvas.width,
    canvas.height
  );

  canvas.classList.remove('hidden');
}

// 기존 게시물 사진 목록 표시
function frtRenderExisting(edit) {
  // STEP 4 사진 다시 편집 중 목록 변경 방지
  if (!frtEditActive(edit) || edit.target) return;

  const list =
    document.getElementById('frtPostPhotoList');

  // STEP 4 사진 선택 및 다시 편집 버튼 연결
  frtPhotoEditActions(edit, list);

  const { photos, thumbs } = edit;

  list.replaceChildren();

  photos.forEach((photo, i) => {
    const item = document.createElement('div');

    item.className = 'frt-post-photo-item';

    // STEP 5-7-6-7-4-B 경량 사진 및 고화질 원본 관리
    let thumb = thumbs.get(photo);

    // 경량 사진이 대표 사진으로 이동하면 원본 준비
    if (i === 0 && thumb?.preview) {
      thumb = null;
    }

    // 이미 불러온 사진은 재사용
    if (!thumb) {
      const img = new Image();

      img.draggable = false;

      thumb = {
        img,
        ready: false,
        failed: false,
        preview: i > 0 && !!photo.loadOriginal
      };

      thumbs.set(photo, thumb);

      // 계정 변경 및 이전 사진 요청 결과 혼입 방지
      const current = () =>
        frtEditActive(edit) &&
        thumbs.get(photo) === thumb;

      const finish = ok => {
        if (!current()) return;

        thumb.ready = ok;
        thumb.failed = !ok;

        if (edit.photos[0] === photo) {
          frtEditCover(edit);
        }

        frtEditStatus(edit);
      };

      // 고화질 원본 불러오기
      const full = async () => {
        if (!current()) return;

        thumb.preview = false;

        // 원본까지 실패하면 반복 요청 방지
        img.onerror = () => finish(false);

        try {
          const url = await photo.loadOriginal();

          if (current()) {
            img.src = url;
          }
        } catch {
          finish(false);
        }
      };

      img.onload = () => finish(true);

      // 경량 사진 실패 시 원본 자동 복구
      img.onerror = thumb.preview
        ? full
        : () => finish(false);

      // 대표 사진은 고화질 원본 사용
      if (i === 0 && photo.loadOriginal) {
        void full();
      } else {
        img.src = photo.url;
      }
    }

    thumb.img.alt = '게시물 사진 ' + (i + 1);

    item.append(thumb.img);

    // 사진 최소 1장 유지
    if (photos.length > 1) {
      const remove =
        document.createElement('button');

      remove.type = 'button';
      remove.className = 'frt-post-photo-remove';
      remove.textContent = '×';

      remove.setAttribute(
        'aria-label',
        (i + 1) + '번 사진 빼기'
      );

      remove.onclick = () => {
        if (
          !frtEditActive(edit) ||
          !list.contains(item)
        ) {
          return;
        }

        photos.splice(i, 1);

        thumbs.delete(photo);

        if (photo.file) {
          URL.revokeObjectURL(photo.url);
        }

        frtRenderExisting(edit);
      };

      item.append(remove);
    }

    list.append(item);
  });

  // 사진 개수 표시
  document.getElementById(
    'frtPostPhotoCount'
  ).textContent = photos.length + ' / 7장';

  // 최대 7장 제한
  frtPostButton.disabled = photos.length >= 7;

  // 기존 사진 정렬 기능 재사용
  frtAddMoveButtons(list, null);

  frtEditCover(edit);
  frtEditStatus(edit);
}

// 기존 게시물에 새로운 앨범 사진 추가
function frtAddExisting(files) {
  const edit = frtPostEdit;

  if (!frtEditActive(edit)) return;

  if (
    files.length + edit.photos.length > 7 ||
    files.some(
      file =>
        file.type &&
        !file.type.startsWith('image/')
    )
  ) {
    window.alert(
      '사진만 선택해 주세요. 최대 ' +
      (7 - edit.photos.length) +
      '장을 추가할 수 있어요.'
    );

    return;
  }

  for (const file of files) {
    edit.photos.push({
      file,
      url: URL.createObjectURL(file)
    });
  }

  frtRenderExisting(edit);
}

// 기존 공개·비공개 선택창 열기
function frtEditVisibility() {
  const edit = frtPostEdit;

  if (
    !frtEditActive(edit) ||
    frtContentUI.publish.disabled ||
    frtVisibilityDialog.open
  ) {
    return;
  }

  const chosen =
    edit.visibility === 'private'
      ? frtVisibilityPrivateBtn
      : frtVisibilityPublicBtn;

  // 현재 공개 범위 표시
  const mark = document.createTextNode(' ✓');

  chosen.append(mark);

  frtVisibilityDialog.addEventListener(
    'close',
    () => mark.remove(),
    { once: true }
  );

  frtVisibilityDialog.showModal();

  chosen.focus();
}

// STEP 5-3 기존 게시물 수정 저장
async function frtSaveExisting(visibility) {
  const edit = frtPostEdit;
  const ui = frtContentUI;

  if (
    !frtEditActive(edit) ||
    edit.target ||
    edit.busy ||
    !frtVisibilityDialog.open ||
    ui.publish.disabled ||
    !['public', 'private'].includes(visibility)
  ) {
    return;
  }

  frtVisibilityDialog.close(visibility);

  edit.visibility = visibility;

  const draft = {
    ...edit.draft,
    visibility,
    photos: edit.photos.slice(),
    caption: document.getElementById(
      'frtContentCaption'
    ).value
  };

  // 저장 중 중복 조작 방지
  edit.busy = true;
  ui.editor.inert = true;
  ui.publish.disabled = true;

  ui.status.textContent =
    '수정 내용을 저장하고 있어요.';

  try {
    await window.frtSocialEditPost(
      draft,
      edit.draft.photos,
      () => frtEditActive(edit)
    );

    // STEP 5-7-7-5 게시물 수정 성공 후 편집 설정 갱신
    if (!frtEditActive(edit)) return;

    // 실제로 재편집한 기록 사진 확인
    const revised = draft.photos.find(
      photo => photo.kind === 'record' && photo.file
    );

    if (revised) {
      try {
        const next = revised.photoSettings;
        const record = frtContentState.record;

        const matches = row =>
          String(row?.id) === String(draft.recordId);

        // 운동 기록 및 편집 설정 유효성 확인
        if (!matches(record) || next?.version !== 1) {
          throw new Error(
            '기록 또는 편집 설정 확인 실패'
          );
        }

        const previous = JSON.stringify(
          record.publishedPhotoSettings
        );

        // 설정이 변경된 경우에만 저장
        if (previous !== JSON.stringify(next)) {
          const result = await frtSaveRecordChange(
            draft.owner,
            frtContentState.epoch,
            records => {
              const item = records.find(matches);

              // 삭제되었거나 변경된 기록 덮어쓰기 방지
              if (
                !item ||
                frtPostStamp(item) !== frtPostStamp(record) ||
                JSON.stringify(
                  item.publishedPhotoSettings
                ) !== previous
              ) {
                throw new Error(
                  '운동 기록의 게시 정보가 변경됐어요.'
                );
              }

              // 최신 편집 설정만 갱신
              item.publishedPhotoSettings = next;

              return records;
            }
          );

          if (!result.success) {
            throw result.error;
          }

          // 계정 변경 및 수정 화면 종료 확인
          if (!result.current || !frtEditActive(edit)) {
            return;
          }

          // 최신 운동 기록 반영
          runRecords = result.records;

          if (
            selectedDetailRecord &&
            matches(selectedDetailRecord)
          ) {
            selectedDetailRecord =
              runRecords.find(matches);
          }
        }

      } catch (error) {
        // 게시물 수정 성공과 편집 설정 저장 실패 구분
        if (frtEditActive(edit)) {
          window.alert(
            '게시물은 수정됐지만 편집 설정을 기기에 저장하지 못했어요.'
          );
        }
      }
    }

  } catch (error) {
    console.error(
      '게시물 수정 저장 오류',
      error
    );

    if (frtEditActive(edit)) {
      ui.status.textContent = error instanceof Error
        ? error.message
        : '저장 결과를 확인하지 못했어요. 게시물을 다시 확인해 주세요.';
    }

    return;

  } finally {
    if (frtPostEdit === edit) {
      edit.busy = false;
      ui.editor.inert = false;
      ui.publish.disabled = false;
    }
  }

  // 저장 성공 후 수정 화면 종료
  if (!frtEditActive(edit)) return;

  frtExitExisting(true);

  renderRecordProfileFeed();
}

// 게시물 수정 종료 및 변경 사항 확인
function frtExitExisting(force = false) {
  const edit = frtPostEdit;

  if (!edit || (edit.busy && !force)) return;

  frtContentUI.editor.inert = false;

  const caption =
    document.getElementById('frtContentCaption');

  const dirty =
    edit.initialText !== caption.value ||
    edit.draft.visibility !== edit.visibility ||
    edit.photos.length !== edit.draft.photos.length ||
    edit.photos.some(
      (photo, i) =>
        photo !== edit.draft.photos[i]
    );

  if (
    !force &&
    dirty &&
    !window.confirm(
      '수정한 내용을 저장하지 않고 돌아갈까요?'
    )
  ) {
    return;
  }

  if (frtVisibilityDialog.open) {
    frtVisibilityDialog.close('cancel');
  }

  // STEP 4 사진 다시 편집 버튼 및 저장 상태 초기화
  edit.actions?.remove();
  frtContentState.saving = false;

  frtPostEdit = null;

  edit.thumbs.clear();

  for (const photo of edit.photos) {
    if (photo.file) {
      URL.revokeObjectURL(photo.url);
    }
  }

  caption.value = '';

  frtPostInput.value = '';
  frtPostButton.disabled = false;

  frtContentUI.status.textContent = '';

  frtContentUI.canvas.setAttribute(
    'aria-label',
    edit.originalLabel ||
      '사진과 러닝 기록 합성 미리보기'
  );

  frtSetWriting(false);

  frtCloseContentEditor();
}

// 계정 변경 시 수정 화면 초기화
window.frtResetExistingPost = () => {
  frtExitExisting(true);
};
// STEP 4-17-1 사진 선택 및 다시 편집 버튼 생성
function frtPhotoEditActions(edit, list) {
  const row =
    edit.actions ||= document.createElement('div');

  row.style.cssText =
    'display:flex;align-items:center;gap:8px;' +
    'flex-wrap:wrap;margin:10px 0';

  row.replaceChildren();

  list.before(row);

  const record = frtContentState.record;

  // 기존 운동 기록 연결 확인
  if (
    !record ||
    String(record.id) !== String(edit.draft.recordId)
  ) {
    row.textContent =
      '운동 기록을 동기화하면 사진을 다시 편집할 수 있어요.';

    return;
  }

  // STEP 5-7-4-4 기존 PNG와 신규 WebP 합성 사진 인식
  const targets = edit.photos.filter(photo =>
    photo.kind === 'record' ||
    (
      !photo.file &&
      /\.(png|webp)$/i.test(photo.path || '') &&
      !/\.feed\.webp$/i.test(photo.path || '')
    )
  );

  // 기록 사진을 구분할 수 없는 경우
  if (targets.length !== 1) {
    row.remove();
    return;
  }

  const target = targets[0];

  // STEP 4-C 하단 기록 사진 편집 버튼
  const button = document.createElement('button');

  button.type = 'button';
  button.id = 'frtEditRecordPhotoBtn';
  button.textContent = '기록 사진 편집';

  // 기존 상단 버튼 스타일 초기화
  row.style.cssText = '';

  row.append(button);

  // 수정 완료 버튼 왼쪽으로 이동
  frtContentUI.publish.before(row);

  // STEP 4-B 기록 사진 다시 편집
  button.onclick = () => {
    if (
      !frtEditActive(edit) ||
      edit.target ||
      frtVisibilityDialog.open ||
      !edit.photos.includes(target)
    ) {
      return;
    }

    edit.target = target;

    row.remove();

    edit.session = ++frtContentState.session;

    frtSetWriting(false);

    frtContentUI.close.setAttribute(
      'aria-label',
      '게시물 수정으로 돌아가기'
    );

    frtContentUI.canvas.setAttribute(
      'aria-label',
      '사진과 러닝 기록 합성 미리보기'
    );

    document.getElementById(
      'frtContentEditorTitle'
    ).textContent =
      '공유하기';

    void frtPreparePhotoEditor(
      record,
      edit.session
    );
  };
}
// STEP 4-17-2 게시물 수정 화면으로 복귀
function frtReturnToPost(edit) {
  if (
    !frtEditActive(edit) ||
    !edit.target
  ) {
    return;
  }

  const s = frtContentState;
  const ui = frtContentUI;

  // 기존 사진 편집 동작 종료
  frtStopContentDrag();

  // 이전 사진 로딩 요청 무효화
  edit.session = ++s.session;
  ++s.imageRequest;

  edit.target = null;
  edit.loading = false;

  s.image = null;
  s.saving = false;

  // 공유하기 화면 초기화
  ui.photos.replaceChildren();
  ui.input.value = '';

  ui.controls.disabled = true;
  ui.save.disabled = true;

  // 게시물 수정 화면 복원
  ui.editor.classList.add('frt-writing');

  ui.canvas.inert = true;
  ui.hint.classList.add('hidden');

  ui.canvas.setAttribute(
    'aria-label',
    '게시물 첫 사진 미리보기'
  );

  ui.close.setAttribute(
    'aria-label',
    '게시물 상세로 돌아가기'
  );

  ui.publish.textContent = '수정 완료';

  document.getElementById(
    'frtContentEditorTitle'
  ).textContent = '게시물 수정';

  // 기존 사진 목록 및 미리보기 복원
  frtRenderExisting(edit);

  ui.editor.scrollTop = 0;

  ui.close.focus({
    preventScroll: true
  });
}
// STEP 4-17-3 편집한 사진을 선택한 위치에 적용
async function frtApplyPhoto(edit) {
  const s = frtContentState;
  const ui = frtContentUI;

  // 편집 가능 상태 확인
  if (
    !frtEditActive(edit) ||
    !edit.target ||
    s.saving ||
    edit.loading ||
    ui.publish.disabled ||
    !frtStatsEditingIsReady()
  ) {
    return;
  }

  const { target, session } = edit;

  // 현재 편집 상태 확인
  const current = () =>
    frtEditActive(edit) &&
    edit.session === session &&
    edit.target === target;

  s.saving = true;

  frtEnableStatsEditing();

  ui.status.textContent =
    '편집한 사진을 적용하고 있어요.';

  let url;

  try {
    // 이동 및 크기 조절 종료
    frtStopContentDrag();

    // 최종 편집 결과 반영
    frtDrawContentPreview();

    // 편집한 사진을 PNG 이미지로 변환
    const blob = await new Promise(resolve =>
      ui.canvas.toBlob(
        resolve,
        'image/png'
      )
    );

    if (!current()) return;

    if (!blob) {
      throw new Error('PNG 변환 실패');
    }

    // 게시물에 사용할 사진 파일 생성
    const file = new File(
      [blob],
      'FreeRunTrip-' + Date.now() + '.png',
      {
        type: 'image/png'
      }
    );

    url = URL.createObjectURL(file);

    const img = new Image();

    img.src = url;

    await img.decode();

    if (!current()) return;

    // 교체할 사진의 위치 확인
    const i = edit.photos.indexOf(target);

    if (i < 0) {
      throw new Error(
        '교체할 사진을 찾지 못했습니다.'
      );
    }

    // STEP 4-B 재편집한 기록 사진 식별
    const photo = {
      kind: 'record',

      // STEP 5-7-7-4 수정 중인 최신 편집 설정 유지
      photoSettings: frtCapturePhotoSettings(),

      file,
      url
    };

    url = null;

    // 기존 기록 사진 위치에 교체
    edit.photos[i] = photo;

    // 기존 미리보기 정리
    edit.thumbs.delete(target);

    if (target.file) {
      URL.revokeObjectURL(target.url);
    }

    // 게시물 수정 화면으로 복귀
    frtReturnToPost(edit);

  } catch (error) {
    if (current()) {
      ui.status.textContent =
        '사진을 적용하지 못했어요. 다른 사진으로 다시 시도해 주세요.';

      console.error(error);
    }

  } finally {
    // 사용하지 않는 임시 이미지 정리
    if (url) {
      URL.revokeObjectURL(url);
    }

    if (current()) {
      s.saving = false;

      frtEnableStatsEditing();
    }
  }
}