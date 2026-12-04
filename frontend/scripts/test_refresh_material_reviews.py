import unittest
from bs4 import BeautifulSoup
import importlib.util
from pathlib import Path
spec=importlib.util.spec_from_file_location("refresh_material_reviews",Path(__file__).with_name("refresh-material-reviews.py"))
module=importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)
parse, withdrawn, norm=module.parse,module.withdrawn,module.norm

def page(title, product, rating, count):
    import json
    return BeautifulSoup("<h1>"+title+"</h1><script type='application/ld+json'>"+json.dumps({"@type":"Product","name":product,"aggregateRating":{"ratingValue":rating,"ratingCount":count,"bestRating":5}})+"</script>","html.parser")

class ReviewSources(unittest.TestCase):
    def test_same_observation(self):
        name="Focusrite Scarlett 2i2 4th Generation"
        self.assertEqual(parse(page(name,name,4.7,375),{norm(name)}),(4.7,375))
    def test_wrong_model(self):
        self.assertIsNone(parse(page("Focusrite Scarlett 2i2 3rd Generation","Focusrite Scarlett 2i2 3rd Generation",4.9,900),{norm("Focusrite Scarlett 2i2 4th Generation")}))
    def test_explicit_withdrawal(self):
        for heading in ["Malheureusement, le produit Audient iD4 MKII n'est plus dans notre catalogue.","The product Audient iD4 MKII is regrettably no longer available.","Audient iD4 MKII nicht mehr im Sortiment"]:
            soup=page(heading,"Audient iD4 MKII",4.7,273)
            self.assertTrue(withdrawn(soup))
            self.assertIsNone(parse(soup,{norm("Audient iD4 MKII")}))
    def test_temporary_stock_not_withdrawn(self):
        self.assertFalse(withdrawn(page("Audient iD4 MKII – temporarily out of stock","Audient iD4 MKII",4.7,273)))
    def test_invalid_count(self):
        self.assertIsNone(parse(page("Audient iD4 MKII","Audient iD4 MKII",4.7,0),{norm("Audient iD4 MKII")}))

if __name__=="__main__":unittest.main()
