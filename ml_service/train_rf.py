"""
train_rf.py
-----------
Trains a Random Forest classifier on the synthetic symptom dataset and saves it to disk.

Why Random Forest?
  - Input is structured/tabular (binary symptom flags) — perfect for tree-based models.
  - Small dataset (~40 rows) — a neural net would overfit instantly.
  - Random Forest gives us *feature importance*, which we expose to the user (interpretability).
  - Built-in handling of feature interactions (e.g., "fever + shortness_of_breath" matters
    more than either alone) without manual feature engineering.

How a Random Forest works (the 10-second elevator pitch):
  1. Build N decision trees, each trained on a bootstrap sample of the data
     and a random subset of features at each split.
  2. For prediction, each tree votes; the majority class wins.
  3. Randomness + averaging reduces variance vs a single decision tree.

Run:
    python train_rf.py
Outputs:
    rf_model.pkl     — the trained pipeline (model + label encoder + feature list)
"""

import os
import joblib
import pandas as pd
from sklearn.ensemble import RandomForestClassifier
from sklearn.model_selection import train_test_split, cross_val_score
from sklearn.metrics import classification_report

HERE = os.path.dirname(os.path.abspath(__file__))
DATA_PATH = os.path.join(HERE, "data", "symptoms.csv")
MODEL_PATH = os.path.join(HERE, "rf_model.pkl")


def main():
    # --- 1. Load the data ---
    df = pd.read_csv(DATA_PATH)
    print(f"📊 Loaded {len(df)} rows, {df.shape[1] - 1} features")

    feature_cols = [c for c in df.columns if c != "disease"]
    X = df[feature_cols].values
    y = df["disease"].values

    # --- 2. Train/test split ---
    # stratify=y keeps the class balance in train and test (important on small datasets)
    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.25, random_state=42, stratify=y
    )

    # --- 3. Define the model ---
    # n_estimators=100 → 100 trees
    # max_depth=None → trees grow until pure (small dataset, so OK)
    # random_state for reproducibility
    model = RandomForestClassifier(
        n_estimators=100,
        max_depth=None,
        min_samples_split=2,
        random_state=42,
        n_jobs=-1,
    )

    # --- 4. Cross-validation on the training set (for an honest accuracy estimate) ---
    cv_scores = cross_val_score(model, X_train, y_train, cv=3)
    print(f"🔁 3-fold CV accuracy on train: {cv_scores.mean():.3f} (+/- {cv_scores.std():.3f})")

    # --- 5. Fit final model on the full training set ---
    model.fit(X_train, y_train)

    # --- 6. Evaluate on held-out test set ---
    y_pred = model.predict(X_test)
    print("\n📋 Classification report on test set:")
    print(classification_report(y_test, y_pred, zero_division=0))

    # --- 7. Feature importances (for explainability in the UI) ---
    importances = sorted(
        zip(feature_cols, model.feature_importances_),
        key=lambda x: x[1],
        reverse=True,
    )
    print("\n🌟 Top feature importances:")
    for name, imp in importances[:5]:
        print(f"  {name:25s}  {imp:.3f}")

    # --- 8. Persist the model + metadata together ---
    bundle = {
        "model": model,
        "feature_cols": feature_cols,
        "classes": list(model.classes_),
    }
    joblib.dump(bundle, MODEL_PATH)
    print(f"\n✅ Saved model to {MODEL_PATH}")


if __name__ == "__main__":
    main()
