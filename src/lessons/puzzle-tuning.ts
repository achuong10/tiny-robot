// Fixed authored resource budgets and directional floor tiles.
// Regenerate only with the explicit scripts/author-puzzles.ts developer command.
import type { Lane } from "../domain/world.ts";
export type PuzzleTuning = Readonly<{ energy: number; lanes?: readonly Lane[] }>;
export const PUZZLE_TUNING: readonly PuzzleTuning[] = [
  {
    "energy": 57
  },
  {
    "energy": 61
  },
  {
    "energy": 62
  },
  {
    "energy": 55
  },
  {
    "energy": 73
  },
  {
    "energy": 67
  },
  {
    "energy": 57
  },
  {
    "energy": 56
  },
  {
    "energy": 50
  },
  {
    "energy": 43
  },
  {
    "energy": 65
  },
  {
    "energy": 31
  },
  {
    "energy": 53
  },
  {
    "energy": 23
  },
  {
    "energy": 34
  },
  {
    "energy": 80
  },
  {
    "energy": 72
  },
  {
    "energy": 54
  },
  {
    "energy": 56
  },
  {
    "energy": 47
  },
  {
    "energy": 36
  },
  {
    "energy": 43
  },
  {
    "energy": 41
  },
  {
    "energy": 55
  },
  {
    "energy": 66
  },
  {
    "energy": 52
  },
  {
    "energy": 36
  },
  {
    "energy": 55
  },
  {
    "energy": 56
  },
  {
    "energy": 47
  },
  {
    "energy": 58,
    "lanes": [
      {
        "cell": {
          "x": 6,
          "y": 2
        },
        "direction": "east"
      },
      {
        "cell": {
          "x": 0,
          "y": 3
        },
        "direction": "south"
      },
      {
        "cell": {
          "x": 5,
          "y": 4
        },
        "direction": "north"
      },
      {
        "cell": {
          "x": 0,
          "y": 1
        },
        "direction": "west"
      }
    ]
  },
  {
    "energy": 63,
    "lanes": [
      {
        "cell": {
          "x": 0,
          "y": 5
        },
        "direction": "south"
      },
      {
        "cell": {
          "x": 5,
          "y": 3
        },
        "direction": "north"
      },
      {
        "cell": {
          "x": 2,
          "y": 5
        },
        "direction": "east"
      },
      {
        "cell": {
          "x": 5,
          "y": 6
        },
        "direction": "south"
      }
    ]
  },
  {
    "energy": 69,
    "lanes": [
      {
        "cell": {
          "x": 6,
          "y": 4
        },
        "direction": "south"
      },
      {
        "cell": {
          "x": 2,
          "y": 2
        },
        "direction": "south"
      },
      {
        "cell": {
          "x": 5,
          "y": 6
        },
        "direction": "south"
      },
      {
        "cell": {
          "x": 1,
          "y": 4
        },
        "direction": "south"
      }
    ]
  },
  {
    "energy": 41,
    "lanes": [
      {
        "cell": {
          "x": 6,
          "y": 3
        },
        "direction": "south"
      },
      {
        "cell": {
          "x": 0,
          "y": 4
        },
        "direction": "west"
      },
      {
        "cell": {
          "x": 2,
          "y": 1
        },
        "direction": "north"
      },
      {
        "cell": {
          "x": 4,
          "y": 1
        },
        "direction": "north"
      }
    ]
  },
  {
    "energy": 75,
    "lanes": [
      {
        "cell": {
          "x": 2,
          "y": 3
        },
        "direction": "north"
      },
      {
        "cell": {
          "x": 2,
          "y": 6
        },
        "direction": "north"
      },
      {
        "cell": {
          "x": 1,
          "y": 2
        },
        "direction": "east"
      },
      {
        "cell": {
          "x": 3,
          "y": 2
        },
        "direction": "south"
      }
    ]
  },
  {
    "energy": 43,
    "lanes": [
      {
        "cell": {
          "x": 2,
          "y": 5
        },
        "direction": "east"
      },
      {
        "cell": {
          "x": 1,
          "y": 1
        },
        "direction": "east"
      },
      {
        "cell": {
          "x": 1,
          "y": 4
        },
        "direction": "south"
      },
      {
        "cell": {
          "x": 3,
          "y": 1
        },
        "direction": "north"
      }
    ]
  },
  {
    "energy": 59,
    "lanes": [
      {
        "cell": {
          "x": 6,
          "y": 4
        },
        "direction": "north"
      },
      {
        "cell": {
          "x": 7,
          "y": 3
        },
        "direction": "south"
      },
      {
        "cell": {
          "x": 1,
          "y": 7
        },
        "direction": "south"
      },
      {
        "cell": {
          "x": 6,
          "y": 5
        },
        "direction": "north"
      }
    ]
  },
  {
    "energy": 58,
    "lanes": [
      {
        "cell": {
          "x": 0,
          "y": 4
        },
        "direction": "south"
      },
      {
        "cell": {
          "x": 7,
          "y": 5
        },
        "direction": "south"
      },
      {
        "cell": {
          "x": 0,
          "y": 2
        },
        "direction": "south"
      },
      {
        "cell": {
          "x": 6,
          "y": 4
        },
        "direction": "north"
      }
    ]
  },
  {
    "energy": 39,
    "lanes": [
      {
        "cell": {
          "x": 7,
          "y": 4
        },
        "direction": "south"
      },
      {
        "cell": {
          "x": 1,
          "y": 5
        },
        "direction": "south"
      },
      {
        "cell": {
          "x": 0,
          "y": 1
        },
        "direction": "north"
      },
      {
        "cell": {
          "x": 3,
          "y": 2
        },
        "direction": "south"
      }
    ]
  },
  {
    "energy": 51,
    "lanes": [
      {
        "cell": {
          "x": 3,
          "y": 1
        },
        "direction": "east"
      },
      {
        "cell": {
          "x": 6,
          "y": 2
        },
        "direction": "south"
      },
      {
        "cell": {
          "x": 1,
          "y": 7
        },
        "direction": "south"
      },
      {
        "cell": {
          "x": 0,
          "y": 3
        },
        "direction": "south"
      }
    ]
  },
  {
    "energy": 59,
    "lanes": [
      {
        "cell": {
          "x": 1,
          "y": 7
        },
        "direction": "south"
      },
      {
        "cell": {
          "x": 6,
          "y": 5
        },
        "direction": "north"
      },
      {
        "cell": {
          "x": 7,
          "y": 4
        },
        "direction": "south"
      },
      {
        "cell": {
          "x": 6,
          "y": 3
        },
        "direction": "north"
      }
    ]
  },
  {
    "energy": 50,
    "lanes": [
      {
        "cell": {
          "x": 3,
          "y": 6
        },
        "direction": "south"
      },
      {
        "cell": {
          "x": 6,
          "y": 7
        },
        "direction": "south"
      },
      {
        "cell": {
          "x": 2,
          "y": 5
        },
        "direction": "north"
      },
      {
        "cell": {
          "x": 1,
          "y": 4
        },
        "direction": "south"
      }
    ]
  },
  {
    "energy": 50,
    "lanes": [
      {
        "cell": {
          "x": 1,
          "y": 0
        },
        "direction": "west"
      },
      {
        "cell": {
          "x": 3,
          "y": 0
        },
        "direction": "north"
      },
      {
        "cell": {
          "x": 3,
          "y": 6
        },
        "direction": "south"
      },
      {
        "cell": {
          "x": 1,
          "y": 1
        },
        "direction": "east"
      }
    ]
  },
  {
    "energy": 40,
    "lanes": [
      {
        "cell": {
          "x": 1,
          "y": 5
        },
        "direction": "south"
      },
      {
        "cell": {
          "x": 0,
          "y": 1
        },
        "direction": "north"
      },
      {
        "cell": {
          "x": 3,
          "y": 2
        },
        "direction": "south"
      },
      {
        "cell": {
          "x": 6,
          "y": 6
        },
        "direction": "south"
      }
    ]
  },
  {
    "energy": 68
  },
  {
    "energy": 73
  },
  {
    "energy": 53,
    "lanes": [
      {
        "cell": {
          "x": 2,
          "y": 0
        },
        "direction": "north"
      },
      {
        "cell": {
          "x": 5,
          "y": 1
        },
        "direction": "north"
      },
      {
        "cell": {
          "x": 5,
          "y": 4
        },
        "direction": "north"
      },
      {
        "cell": {
          "x": 7,
          "y": 4
        },
        "direction": "south"
      },
      {
        "cell": {
          "x": 3,
          "y": 2
        },
        "direction": "south"
      }
    ]
  },
  {
    "energy": 71
  },
  {
    "energy": 57,
    "lanes": [
      {
        "cell": {
          "x": 3,
          "y": 0
        },
        "direction": "north"
      },
      {
        "cell": {
          "x": 3,
          "y": 6
        },
        "direction": "south"
      },
      {
        "cell": {
          "x": 2,
          "y": 0
        },
        "direction": "west"
      },
      {
        "cell": {
          "x": 1,
          "y": 5
        },
        "direction": "south"
      },
      {
        "cell": {
          "x": 1,
          "y": 0
        },
        "direction": "west"
      }
    ]
  },
  {
    "energy": 57
  },
  {
    "energy": 75,
    "lanes": [
      {
        "cell": {
          "x": 4,
          "y": 0
        },
        "direction": "north"
      },
      {
        "cell": {
          "x": 0,
          "y": 1
        },
        "direction": "north"
      },
      {
        "cell": {
          "x": 3,
          "y": 2
        },
        "direction": "south"
      },
      {
        "cell": {
          "x": 3,
          "y": 5
        },
        "direction": "south"
      },
      {
        "cell": {
          "x": 7,
          "y": 5
        },
        "direction": "south"
      }
    ]
  },
  {
    "energy": 41,
    "lanes": [
      {
        "cell": {
          "x": 3,
          "y": 1
        },
        "direction": "east"
      },
      {
        "cell": {
          "x": 1,
          "y": 7
        },
        "direction": "south"
      },
      {
        "cell": {
          "x": 0,
          "y": 3
        },
        "direction": "south"
      },
      {
        "cell": {
          "x": 3,
          "y": 4
        },
        "direction": "south"
      },
      {
        "cell": {
          "x": 2,
          "y": 0
        },
        "direction": "north"
      }
    ]
  },
  {
    "energy": 51,
    "lanes": [
      {
        "cell": {
          "x": 1,
          "y": 7
        },
        "direction": "south"
      },
      {
        "cell": {
          "x": 6,
          "y": 5
        },
        "direction": "south"
      },
      {
        "cell": {
          "x": 2,
          "y": 0
        },
        "direction": "north"
      },
      {
        "cell": {
          "x": 2,
          "y": 3
        },
        "direction": "north"
      },
      {
        "cell": {
          "x": 2,
          "y": 6
        },
        "direction": "north"
      }
    ]
  },
  {
    "energy": 49
  },
  {
    "energy": 57,
    "lanes": [
      {
        "cell": {
          "x": 2,
          "y": 0
        },
        "direction": "west"
      },
      {
        "cell": {
          "x": 1,
          "y": 2
        },
        "direction": "south"
      },
      {
        "cell": {
          "x": 1,
          "y": 5
        },
        "direction": "south"
      },
      {
        "cell": {
          "x": 1,
          "y": 0
        },
        "direction": "west"
      },
      {
        "cell": {
          "x": 1,
          "y": 3
        },
        "direction": "south"
      }
    ]
  },
  {
    "energy": 47,
    "lanes": [
      {
        "cell": {
          "x": 0,
          "y": 5
        },
        "direction": "south"
      },
      {
        "cell": {
          "x": 7,
          "y": 3
        },
        "direction": "south"
      },
      {
        "cell": {
          "x": 3,
          "y": 1
        },
        "direction": "east"
      },
      {
        "cell": {
          "x": 1,
          "y": 7
        },
        "direction": "south"
      },
      {
        "cell": {
          "x": 6,
          "y": 5
        },
        "direction": "north"
      }
    ]
  },
  {
    "energy": 58
  },
  {
    "energy": 25,
    "lanes": [
      {
        "cell": {
          "x": 6,
          "y": 2
        },
        "direction": "south"
      },
      {
        "cell": {
          "x": 6,
          "y": 5
        },
        "direction": "west"
      },
      {
        "cell": {
          "x": 2,
          "y": 0
        },
        "direction": "east"
      },
      {
        "cell": {
          "x": 0,
          "y": 6
        },
        "direction": "south"
      },
      {
        "cell": {
          "x": 7,
          "y": 4
        },
        "direction": "south"
      }
    ]
  },
  {
    "energy": 51
  },
  {
    "energy": 50,
    "lanes": [
      {
        "cell": {
          "x": 4,
          "y": 0
        },
        "direction": "north"
      },
      {
        "cell": {
          "x": 4,
          "y": 3
        },
        "direction": "north"
      },
      {
        "cell": {
          "x": 0,
          "y": 1
        },
        "direction": "north"
      },
      {
        "cell": {
          "x": 3,
          "y": 2
        },
        "direction": "south"
      },
      {
        "cell": {
          "x": 4,
          "y": 1
        },
        "direction": "north"
      }
    ]
  },
  {
    "energy": 67,
    "lanes": [
      {
        "cell": {
          "x": 6,
          "y": 7
        },
        "direction": "south"
      },
      {
        "cell": {
          "x": 4,
          "y": 2
        },
        "direction": "north"
      },
      {
        "cell": {
          "x": 3,
          "y": 1
        },
        "direction": "south"
      },
      {
        "cell": {
          "x": 4,
          "y": 0
        },
        "direction": "north"
      },
      {
        "cell": {
          "x": 0,
          "y": 1
        },
        "direction": "north"
      },
      {
        "cell": {
          "x": 3,
          "y": 2
        },
        "direction": "south"
      }
    ]
  },
  {
    "energy": 55,
    "lanes": [
      {
        "cell": {
          "x": 4,
          "y": 1
        },
        "direction": "north"
      },
      {
        "cell": {
          "x": 4,
          "y": 4
        },
        "direction": "north"
      },
      {
        "cell": {
          "x": 7,
          "y": 5
        },
        "direction": "south"
      },
      {
        "cell": {
          "x": 6,
          "y": 1
        },
        "direction": "north"
      },
      {
        "cell": {
          "x": 6,
          "y": 7
        },
        "direction": "south"
      },
      {
        "cell": {
          "x": 4,
          "y": 2
        },
        "direction": "north"
      }
    ]
  },
  {
    "energy": 77
  },
  {
    "energy": 53,
    "lanes": [
      {
        "cell": {
          "x": 4,
          "y": 0
        },
        "direction": "north"
      },
      {
        "cell": {
          "x": 0,
          "y": 1
        },
        "direction": "north"
      },
      {
        "cell": {
          "x": 3,
          "y": 2
        },
        "direction": "south"
      },
      {
        "cell": {
          "x": 3,
          "y": 5
        },
        "direction": "south"
      },
      {
        "cell": {
          "x": 4,
          "y": 1
        },
        "direction": "north"
      },
      {
        "cell": {
          "x": 7,
          "y": 5
        },
        "direction": "south"
      }
    ]
  },
  {
    "energy": 49,
    "lanes": [
      {
        "cell": {
          "x": 4,
          "y": 2
        },
        "direction": "north"
      },
      {
        "cell": {
          "x": 3,
          "y": 1
        },
        "direction": "south"
      },
      {
        "cell": {
          "x": 4,
          "y": 0
        },
        "direction": "north"
      },
      {
        "cell": {
          "x": 4,
          "y": 3
        },
        "direction": "north"
      },
      {
        "cell": {
          "x": 0,
          "y": 1
        },
        "direction": "north"
      },
      {
        "cell": {
          "x": 3,
          "y": 2
        },
        "direction": "south"
      }
    ]
  },
  {
    "energy": 82,
    "lanes": [
      {
        "cell": {
          "x": 7,
          "y": 5
        },
        "direction": "east"
      },
      {
        "cell": {
          "x": 6,
          "y": 1
        },
        "direction": "north"
      },
      {
        "cell": {
          "x": 3,
          "y": 3
        },
        "direction": "south"
      },
      {
        "cell": {
          "x": 6,
          "y": 7
        },
        "direction": "south"
      },
      {
        "cell": {
          "x": 3,
          "y": 1
        },
        "direction": "south"
      },
      {
        "cell": {
          "x": 3,
          "y": 4
        },
        "direction": "south"
      }
    ]
  },
  {
    "energy": 75,
    "lanes": [
      {
        "cell": {
          "x": 1,
          "y": 0
        },
        "direction": "north"
      },
      {
        "cell": {
          "x": 4,
          "y": 1
        },
        "direction": "north"
      },
      {
        "cell": {
          "x": 7,
          "y": 5
        },
        "direction": "east"
      },
      {
        "cell": {
          "x": 6,
          "y": 1
        },
        "direction": "north"
      },
      {
        "cell": {
          "x": 6,
          "y": 7
        },
        "direction": "south"
      },
      {
        "cell": {
          "x": 4,
          "y": 2
        },
        "direction": "north"
      }
    ]
  },
  {
    "energy": 50,
    "lanes": [
      {
        "cell": {
          "x": 4,
          "y": 0
        },
        "direction": "north"
      },
      {
        "cell": {
          "x": 4,
          "y": 3
        },
        "direction": "north"
      },
      {
        "cell": {
          "x": 0,
          "y": 1
        },
        "direction": "north"
      },
      {
        "cell": {
          "x": 3,
          "y": 2
        },
        "direction": "south"
      },
      {
        "cell": {
          "x": 4,
          "y": 1
        },
        "direction": "north"
      },
      {
        "cell": {
          "x": 7,
          "y": 5
        },
        "direction": "east"
      }
    ]
  },
  {
    "energy": 71,
    "lanes": [
      {
        "cell": {
          "x": 3,
          "y": 1
        },
        "direction": "south"
      },
      {
        "cell": {
          "x": 4,
          "y": 0
        },
        "direction": "north"
      },
      {
        "cell": {
          "x": 3,
          "y": 5
        },
        "direction": "south"
      },
      {
        "cell": {
          "x": 1,
          "y": 0
        },
        "direction": "north"
      },
      {
        "cell": {
          "x": 4,
          "y": 1
        },
        "direction": "north"
      },
      {
        "cell": {
          "x": 4,
          "y": 4
        },
        "direction": "north"
      }
    ]
  },
  {
    "energy": 78,
    "lanes": [
      {
        "cell": {
          "x": 6,
          "y": 7
        },
        "direction": "south"
      },
      {
        "cell": {
          "x": 4,
          "y": 2
        },
        "direction": "north"
      },
      {
        "cell": {
          "x": 3,
          "y": 1
        },
        "direction": "south"
      },
      {
        "cell": {
          "x": 4,
          "y": 0
        },
        "direction": "north"
      },
      {
        "cell": {
          "x": 3,
          "y": 2
        },
        "direction": "south"
      },
      {
        "cell": {
          "x": 3,
          "y": 5
        },
        "direction": "south"
      }
    ]
  }
];
