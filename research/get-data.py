"""Fetch the 504 people's answers used by real-answers.ts.

The answers were collected by Pasquale Anselmi and Florian Wickelmaier (University of Tuebingen, 2010)
and ship with the R package pks (GPL). They are not copied into this repository.

    pip install rdata pandas
    python3 research/get-data.py
"""
import io, pathlib, tarfile, urllib.request, warnings
import rdata

warnings.filterwarnings("ignore")
here = pathlib.Path(__file__).parent / "data"
here.mkdir(exist_ok=True)
raw = urllib.request.urlopen("https://codeload.github.com/cran/pks/tar.gz/HEAD").read()
with tarfile.open(fileobj=io.BytesIO(raw)) as tar:
    name = next(n for n in tar.getnames() if n.endswith("data/probability.rda"))
    (here / "probability.rda").write_bytes(tar.extractfile(name).read())
table = rdata.read_rda(here / "probability.rda")["probability"]
table.to_csv(here / "probability.csv", index=False)
print(len(table), "people")
