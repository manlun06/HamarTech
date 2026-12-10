import { MapContainer, Marker, Popup, TileLayer, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

type MapActivity = { id: string; title: string; day: string; time: string };
type Props = { activities: MapActivity[]; onSelect: (id: string) => void };

const cultureHouse: [number, number] = [60.7952768, 11.0652273];
const tileUrl = import.meta.env.VITE_OSM_TILE_URL || 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';

const marker = L.divIcon({
  className: 'hamar-marker-shell',
  html: '<span class="hamar-marker"><span>H</span></span>',
  iconSize: [42, 48],
  iconAnchor: [21, 44],
  popupAnchor: [0, -40],
});

function RecenterButton() {
  const map = useMap();
  return <button className="map-recenter" onClick={() => map.setView(cultureHouse, 15)} aria-label="Sentrer kartet på Hamar Kulturhus">◎</button>;
}

export default function MapPanel({ activities, onSelect }: Props) {
  return <div className="map-interactive" role="region" aria-label="Interaktivt kart over Hamar Kulturhus">
    <div className="map-frame">
      <MapContainer center={cultureHouse} zoom={14} minZoom={11} maxZoom={19} scrollWheelZoom={false} className="leaflet-map">
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap contributors</a>'
          url={tileUrl}
        />
        <Marker position={cultureHouse} icon={marker}>
          <Popup>
            <strong>Hamar Kulturhus</strong><br/>
            Torggata 100, 2317 Hamar<br/>
            <small>Oppmøtested · 2. etasje</small>
            <div className="map-popup-events">{activities.map(activity => <button key={activity.id} onClick={() => onSelect(activity.id)}>{activity.day}: {activity.title} ↗</button>)}</div>
          </Popup>
        </Marker>
        <RecenterButton />
      </MapContainer>
      <div className="map-caption"><span className="map-caption-dot"/>Hamar Kulturhus <span>·</span> oppmøtested i 2. etasje</div>
    </div>
    <div className="map-events" aria-label="Aktiviteter på kartet">{activities.map(activity => <button key={activity.id} onClick={() => onSelect(activity.id)}><b>{activity.day}</b> · {activity.title}</button>)}</div>
  </div>;
}
