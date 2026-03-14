import networkx as nx
import random
from models.schemas import Coordinates
from typing import List, Dict, Tuple, Optional

# Simulated city nodes (lat, lng) with names — modeled after a generic city grid
CITY_NODES = {
    "station_north":    (28.720, 77.100),
    "station_south":    (28.680, 77.100),
    "station_east":     (28.700, 77.140),
    "station_west":     (28.700, 77.060),
    "central_hub":      (28.700, 77.100),
    "hospital_A":       (28.710, 77.090),
    "hospital_B":       (28.690, 77.115),
    "fire_dept_1":      (28.715, 77.110),
    "fire_dept_2":      (28.685, 77.085),
    "police_hq":        (28.705, 77.095),
    "market_square":    (28.698, 77.102),
    "residential_N":    (28.725, 77.098),
    "residential_S":    (28.675, 77.103),
    "industrial_zone":  (28.702, 77.055),
    "airport":          (28.730, 77.130),
    "bridge_main":      (28.700, 77.080),
    "bridge_east":      (28.700, 77.120),
    "park_central":     (28.705, 77.100),
    "university":       (28.712, 77.108),
    "mall_district":    (28.693, 77.097),
}

# Edges (from, to, weight=travel_time_minutes)
CITY_EDGES = [
    ("station_north",   "central_hub",    4),
    ("station_south",   "central_hub",    4),
    ("station_east",    "central_hub",    5),
    ("station_west",    "central_hub",    5),
    ("central_hub",     "hospital_A",     3),
    ("central_hub",     "hospital_B",     4),
    ("central_hub",     "park_central",   2),
    ("central_hub",     "market_square",  2),
    ("hospital_A",      "fire_dept_1",    4),
    ("hospital_A",      "university",     3),
    ("hospital_B",      "fire_dept_2",    3),
    ("hospital_B",      "mall_district",  4),
    ("fire_dept_1",     "station_north",  5),
    ("fire_dept_1",     "police_hq",      3),
    ("fire_dept_2",     "station_south",  5),
    ("fire_dept_2",     "bridge_main",    4),
    ("police_hq",       "market_square",  2),
    ("police_hq",       "central_hub",    2),
    ("market_square",   "residential_S",  5),
    ("market_square",   "mall_district",  3),
    ("residential_N",   "station_north",  3),
    ("residential_N",   "university",     4),
    ("residential_S",   "station_south",  3),
    ("industrial_zone", "station_west",   6),
    ("industrial_zone", "bridge_main",    5),
    ("airport",         "station_north",  8),
    ("airport",         "station_east",   7),
    ("bridge_main",     "station_west",   3),
    ("bridge_main",     "central_hub",    5),
    ("bridge_east",     "station_east",   3),
    ("bridge_east",     "central_hub",    4),
    ("university",      "fire_dept_1",    3),
    ("park_central",    "residential_N",  4),
    ("mall_district",   "residential_S",  3),
]

class CityGraph:
    def __init__(self):
        self.G = nx.Graph()
        self.blocked_edges: set = set()
        self._build_graph()

    def _build_graph(self):
        for node_id, (lat, lng) in CITY_NODES.items():
            self.G.add_node(node_id, lat=lat, lng=lng)
        for u, v, w in CITY_EDGES:
            self.G.add_edge(u, v, weight=w)

    def get_node_coords(self, node_id: str) -> Coordinates:
        data = self.G.nodes[node_id]
        return Coordinates(lat=data["lat"], lng=data["lng"])

    def nearest_node(self, coords: Coordinates) -> str:
        """Find the nearest graph node to given coordinates."""
        min_dist = float("inf")
        nearest = "central_hub"
        for node_id, (lat, lng) in CITY_NODES.items():
            dist = ((coords.lat - lat)**2 + (coords.lng - lng)**2) ** 0.5
            if dist < min_dist:
                min_dist = dist
                nearest = node_id
        return nearest

    def shortest_path(
        self, from_node: str, to_node: str, avoid_blocked: bool = True
    ) -> Tuple[List[str], int]:
        """Returns (path_node_list, total_weight)."""
        try:
            if avoid_blocked and self.blocked_edges:
                G_temp = self.G.copy()
                for u, v in self.blocked_edges:
                    if G_temp.has_edge(u, v):
                        G_temp.remove_edge(u, v)
                path = nx.shortest_path(G_temp, from_node, to_node, weight="weight")
                length = nx.shortest_path_length(G_temp, from_node, to_node, weight="weight")
            else:
                path = nx.shortest_path(self.G, from_node, to_node, weight="weight")
                length = nx.shortest_path_length(self.G, from_node, to_node, weight="weight")
            return path, int(length)
        except nx.NetworkXNoPath:
            # Fallback: ignore blocked roads
            path = nx.shortest_path(self.G, from_node, to_node, weight="weight")
            length = nx.shortest_path_length(self.G, from_node, to_node, weight="weight")
            return path, int(length)

    def path_to_coords(self, path: List[str]) -> List[Coordinates]:
        return [self.get_node_coords(n) for n in path]

    def block_road(self, from_node: str, to_node: str):
        self.blocked_edges.add((from_node, to_node))
        self.blocked_edges.add((to_node, from_node))

    def unblock_road(self, from_node: str, to_node: str):
        self.blocked_edges.discard((from_node, to_node))
        self.blocked_edges.discard((to_node, from_node))

    def all_nodes(self) -> Dict:
        result = {}
        for node_id in self.G.nodes:
            result[node_id] = self.get_node_coords(node_id)
        return result


# Singleton
city_graph = CityGraph()
