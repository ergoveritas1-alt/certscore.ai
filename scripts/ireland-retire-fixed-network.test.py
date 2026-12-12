"""Offline regression checks for the post-cutover guards."""
import datetime as dt
import importlib.util
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

spec = importlib.util.spec_from_file_location('retire',Path(__file__).with_name('ireland-retire-fixed-network.py'))
retire = importlib.util.module_from_spec(spec)
spec.loader.exec_module(retire)


class Checks(unittest.TestCase):
    def test_missing_post_switch_proof(self):
        with tempfile.TemporaryDirectory() as tmp, patch.object(retire,'aws') as client:
            d=Path(tmp)
            manifest=[dict(functionName=retire.BASE+'peer-'+o,route=dict(origin=o.replace('-','_'),expectedPublicIpHash=o))
                      for o in retire.ORIGINS]
            retire.save(d,'candidate',manifest)
            (d/'digest').write_text('test')
            for phase in ('before','after'):
                ids={v['route']['origin']:phase+v['functionName'] for v in manifest}
                retire.save(d,phase+'-ids',ids)
                retire.save(d,phase+'-verified',dict(imageDigest='test',canaries=[
                    dict(scanId=i,origin=o,ipHash=o.replace('_','-'),completedPages=2,
                         startingPageObserved=True,crawledPageObserved=True,gpcObserved=True)
                    for o,i in ids.items()]))
                if phase=='after':
                    with self.assertRaises(FileNotFoundError):
                        retire.guard(d)
                retire.save(d,phase+'-db',dict(time=dt.datetime.now(dt.timezone.utc).isoformat(),
                            verified=6, oldActivePages=1, oldActiveScans=0, oldActiveCrawls=0))
            with self.assertRaisesRegex(RuntimeError,'drain'):
                retire.guard(d)
            client.assert_not_called()

    def test_delayed_message_blocks_pause(self):
        with patch.object(retire,'aws',return_value=dict(Attributes=dict(ApproximateNumberOfMessages='0',
              ApproximateNumberOfMessagesNotVisible='0', ApproximateNumberOfMessagesDelayed='1'))):
            with self.assertRaisesRegex(RuntimeError,'not drained'):
                retire.queue('queue')

    def test_unexpected_stack_rejected(self):
        with patch.object(retire,'aws',return_value=dict(StackResourceSummaries=[
            dict(LogicalResourceId='ExternalWeb',PhysicalResourceId='web')])):
            with self.assertRaisesRegex(RuntimeError,'Unexpected resources'):
                retire.retire_provider('service-control')


if __name__=='__main__':
    unittest.main()
