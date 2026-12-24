import sys
import os
import json
import warnings
warnings.filterwarnings("ignore")
import joblib
import numpy as np

# The exact 8 physical and chemical parameters, in the order used for training
REQUIRED_PARAMETERS = ['pH', 'Turbidity', 'Temperature', 'DO', 'BOD', 'Lead', 'Mercury', 'Arsenic']

# Alternative spelling mappings to handle various key conventions
ALTERNATIVE_KEY_NAMES = {
    'Turbidity': ['Turbidity (NTU)', 'turbidity'],
    'Temperature': ['Temperature (°C)', 'Temperature (Â°C)', 'temperature'],
    'DO': ['DO (mg/L)', 'do', 'dissolvedOxygen'],
    'BOD': ['BOD (mg/L)', 'bod', 'biochemicalOxygenDemand'],
    'Lead': ['Lead (mg/L)', 'lead'],
    'Mercury': ['Mercury (mg/L)', 'mercury'],
    'Arsenic': ['Arsenic (mg/L)', 'arsenic'],
    'pH': ['ph', 'PH']
}

# Class weights: Class 0 = 100% clean, Class 1 = 50% clean, Class 2 = 0% clean
DRINKABILITY_WEIGHTS = np.array([1.0, 0.5, 0.0])


def extract_features(sample):
    """Returns the 8 feature values of one sample in training order."""
    feature_values = []
    for parameter_name in REQUIRED_PARAMETERS:
        for key in [parameter_name] + ALTERNATIVE_KEY_NAMES[parameter_name]:
            if sample.get(key) is not None:
                feature_values.append(float(sample[key]))
                break
        else:
            raise ValueError(f"Required water parameter '{parameter_name}' was not provided.")
    return feature_values


def load_artifact(file_name):
    artifact_path = os.path.join(os.path.dirname(os.path.abspath(__file__)), file_name)
    return joblib.load(artifact_path) if os.path.exists(artifact_path) else None


def predict_samples(samples):
    """Predicts all samples together so the model files are loaded only once."""
    scaler = load_artifact("scaler.pkl")
    trained_model = load_artifact("model.pkl")
    anomaly_detector = load_artifact("anomaly_detector.pkl")
    if scaler is None or trained_model is None:
        raise FileNotFoundError("Model or Scaler (.pkl) files not found in backend/ml-predict directory.")

    scaled_features = scaler.transform(np.array([extract_features(sample) for sample in samples]))

    # Probabilities across [Class 0: Clean, Class 1: Moderate, Class 2: Polluted]
    class_probabilities = trained_model.predict_proba(scaled_features)
    drinkability_scores = np.clip(class_probabilities @ DRINKABILITY_WEIGHTS * 100.0, 0.0, 100.0)
    predicted_classes = trained_model.predict(scaled_features)

    # IsolationForest returns -1 for anomaly, 1 for inlier. Its decision function is negative
    # for outliers, so it is flipped into a 0-1 score where higher = more anomalous.
    anomaly_flags = np.zeros(len(samples), dtype=bool)
    anomaly_scores = np.zeros(len(samples))
    if anomaly_detector is not None:
        anomaly_flags = anomaly_detector.predict(scaled_features) == -1
        anomaly_scores = np.clip(-anomaly_detector.decision_function(scaled_features) * 2.0, 0.0, 1.0)

    return [
        {
            "drinkabilityScore": round(float(drinkability_scores[i]), 2),
            "predictedClass": int(predicted_classes[i]),
            "isAnomaly": bool(anomaly_flags[i]),
            "anomalyScore": round(float(anomaly_scores[i]), 4),
            "classProbabilities": {
                "class0_clean": round(float(class_probabilities[i][0]), 4),
                "class1_moderate": round(float(class_probabilities[i][1]), 4),
                "class2_polluted": round(float(class_probabilities[i][2]), 4)
            }
        }
        for i in range(len(samples))
    ]


def run_prediction():
    """Reads one sample (object) or many (array) from the argument or stdin and prints JSON."""
    try:
        input_data = json.loads(sys.argv[1] if len(sys.argv) > 1 else sys.stdin.buffer.read())
        if isinstance(input_data, list):
            print(json.dumps({"success": True, "predictions": predict_samples(input_data)}))
        else:
            print(json.dumps({"success": True, **predict_samples([input_data])[0]}))
    except Exception as general_error:
        print(json.dumps({"success": False, "error": str(general_error)}))
        sys.exit(1)


if __name__ == "__main__":
    run_prediction()
