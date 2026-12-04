import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch
from orchestrator.pipeline import ART,ROOT,bundle,dump,generate,ingest,promote,read,repair,review,state

class PipelineTest(unittest.TestCase):
    def test_gate_repair_and_hash(self):
        with tempfile.TemporaryDirectory() as tmp,patch('orchestrator.pipeline.ART',Path(tmp)):
            folder=generate('test',read(ROOT/'technical-specs/constructor.json'),
              read(ROOT/'contracts/classes.json'),{'shell':'#223344','steel':'#557787','light':'#bbbbaa',
                    'accent':'#ffe599','body_width':16,'tool_length':16},{},
              'providers.procedural',fixture='missing')
            self.assertEqual(state(folder),'VALIDATION_FAILED')
            self.assertTrue(any(f['rule']=='missing_frame' for f in read(folder/'metrics.json')['findings']))
            with self.assertRaises(ValueError): promote(folder)
            revision=repair(folder)
            self.assertEqual(state(revision),'AUDIT_PENDING')
            blind=bundle(revision)
            self.assertFalse((blind/'generation.json').exists())
            self.assertFalse((blind/'events.jsonl').exists())
            ingest(revision,{'verdict':'pass','source':'synthetic test mock',
                             'findings':[],'scores':{'anatomy':70,'aesthetic':75}})
            self.assertEqual(state(revision),'HUMAN_REVIEW_PENDING')
            with self.assertRaises(ValueError): promote(revision)
            review(revision,'approve','Approval fixture in a temporary directory.')
            file=revision/'idle.png'
            old=file.read_bytes()
            file.write_bytes(old+b' altered')
            with self.assertRaises(ValueError): promote(revision)
            file.write_bytes(old)
            self.assertEqual(state(promote(revision)),'PRODUCTION_READY')
