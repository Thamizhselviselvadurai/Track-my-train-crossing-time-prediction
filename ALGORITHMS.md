# RailPredict Prediction Algorithms

This document describes the logic used to calculate ETAs, train crossings, and gate closures.

## 1. Dynamic ETA Calculation
The Estimated Time of Arrival (ETA) is calculated using the formula:

$$ETA = T_{current} + (D_{remaining} / V_{eff}) + \Delta_{delay}$$

Where:
- $D_{remaining}$: Distance to the next station in KM.
- $V_{eff}$: Effective speed, calculated as $(V_{current} + V_{average}) / 2$.
- $\Delta_{delay}$: Current cumulative delay of the train.

**Implementation Note:** As the train approaches a station, $V_{eff}$ is dynamically adjusted to account for deceleration and halt time.

## 2. Train Crossing Prediction
Crossing prediction identifies when two trains (Up and Down) will meet.

**Algorithm:**
1. Determine positions relative to a common reference point (e.g., Station MAS).
2. Calculate relative speed: $V_{rel} = V_{train1} + V_{train2}$.
3. Calculate distance between trains: $D_{between} = |Pos_{train2} - Pos_{train1}|$.
4. Time to cross: $T_{cross} = D_{between} / V_{rel}$.
5. Crossing Location: $Pos_{cross} = Pos_{train1} + (V_{train1} * T_{cross})$.

## 3. Level Crossing Gate Closure
Predicting when a road-level crossing gate will close for a train.

**Rule-based Analysis:**
- Gates typically close 5 minutes before arrival or when the train is 2KM away (whichever is earlier for safety).
- **Closure Prediction**: $T_{closure} = \max(0, T_{arrival} - T_{buffer})$.
- The system alerts road users when the closure time is within a 10-minute window.

## 4. Delay Impact Analysis
The engine recursively applies delays to subsequent stations based on "make-up" time potential:
- If a train is delayed by $X$ minutes, it attempts to recover speed on sections with higher speed limits.
- Impact on $Station_{n+1} = \max(0, Delay_n - Recovery_{potential})$.
