import sys
import os
import json
import warnings
warnings.filterwarnings("ignore")
import joblib
import numpy as np

# The exact 8 physical and chemical parameters, in the order used for training
REQUIRED_PARAMETERS = ['pH', 'Turbidity', 'Temperature', 'DO', 'BOD', 'Lead', 'Mercury', 'Arsenic']

# Class weights: Class 0 = 100% clean, Class 1 = 50% clean, Class 2 = 0% clean
DRINKABILITY_WEIGHTS = np.array([1.0, 0.5, 0.0])


def extract_features(sample):
    """Returns the 8 feature values of one sample in training order."""
    for parameter_name in REQUIRED_PARAMETERS:
        if sample.get(parameter_name) is None:
            raise ValueError(f"Required water parameter '{parameter_name}' was not provided.")
    return [float(sample[parameter_name]) for parameter_name in REQUIRED_PARAMETERS]


def load_artifact(file_name):
    artifact_path = os.path.join(os.path.dirname(os.path.abspath(__file__)), file_name)
    return joblib.load(artifact_path) if os.path.exists(artifact_path) else None


def load_models():
    """Loads the scaler, the classifier and the optional anomaly detector."""
    scaler = load_artifact("scaler.pkl")
    trained_model = load_artifact("model.pkl")
    if scaler is None or trained_model is None:
        raise FileNotFoundError("Model or Scaler (.pkl) files not found in backend/ml-predict directory.")
    return scaler, trained_model, load_artifact("anomaly_detector.pkl")


def predict_samples(samples, models):
    """Predicts all samples of one request together."""
    scaler, trained_model, anomaly_detector = models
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
            "anomalyScore": round(float(anomaly_scores[i]), 4)
        }
        for i in range(len(samples))
    ]


def serve_predictions():
    """
    Loads the models once, then answers one JSON request per line until stdin closes:
    {"id": 1, "samples": [...]} -> {"id": 1, "success": true, "predictions": [...]}
    """
    # Only replies may reach stdout, so anything a library prints goes to stderr
    reply_stream, sys.stdout = sys.stdout, sys.stderr
    models = load_models()
    # The first prediction is slower than the rest, so it is done before any request
    predict_samples([dict.fromkeys(REQUIRED_PARAMETERS, 0.0)], models)

    for line in sys.stdin.buffer:
        request_id = None
        try:
            request = json.loads(line)
            request_id = request["id"]
            reply = {"success": True, "predictions": predict_samples(request["samples"], models)}
        except Exception as general_error:
            reply = {"success": False, "error": str(general_error)}
        print(json.dumps({"id": request_id, **reply}), file=reply_stream, flush=True)


if __name__ == "__main__":
    serve_predictions()
